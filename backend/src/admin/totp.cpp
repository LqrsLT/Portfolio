#include "admin/totp.hpp"

#include "database/transaction.hpp"

#include <pqxx/pqxx>

#include <cstddef>
#include <cstdlib>
#include <format>
#include <string>
#include <string_view>

namespace
{
    constexpr const char* SECRET_ENV = "ADMIN_TOTP_SECRET";

    // RFC 4226 asks for at least 128 bits. A shorter secret is a typo, not a choice.
    constexpr std::size_t MIN_SECRET_BYTES = 16;

    constexpr int BITS_PER_CHAR      = 5;
    constexpr int BITS_PER_BYTE      = 8;
    constexpr unsigned int BYTE_MASK = 0xff;

    // Each step's hmac, then the RFC 4226 truncation to six digits. Postgres gives
    // & | << one precedence, so every step is in parentheses.
    constexpr const char* MATCHING_STEP_SQL =
        "WITH steps AS ("
        "  SELECT floor(extract(epoch FROM now()) / 30)::bigint + d AS step"
        "  FROM generate_series(-1, 1) AS d"
        "), macs AS ("
        "  SELECT step, hmac(int8send(step), decode($1, 'hex'), 'sha1') AS mac FROM steps"
        "), picked AS ("
        "  SELECT step, mac, get_byte(mac, 19) & 15 AS at FROM macs"
        ") "
        "SELECT step FROM picked "
        "WHERE ((((get_byte(mac, at) & 127)::bigint << 24)"
        "      | (get_byte(mac, at + 1)::bigint << 16)"
        "      | (get_byte(mac, at + 2)::bigint << 8)"
        "      | get_byte(mac, at + 3)::bigint) % 1000000) = $2 "
        "ORDER BY step DESC LIMIT 1";

    // the value of one base32 character, or -1 when it is not one
    int base32_value(char c)
    {
        if (c >= 'A' && c <= 'Z')
        {
            return c - 'A';
        }
        if (c >= 'a' && c <= 'z')
        {
            return c - 'a';
        }
        if (c >= '2' && c <= '7')
        {
            return c - '2' + 26;
        }
        return -1;
    }

    std::string to_hex(const std::vector<std::uint8_t>& bytes)
    {
        std::string out;
        out.reserve(bytes.size() * 2);
        for (const std::uint8_t byte : bytes)
        {
            out += std::format("{:02x}", static_cast<unsigned int>(byte));
        }
        return out;
    }

    // base32 as authenticator apps write it
    std::expected<std::vector<std::uint8_t>, TOTP::TOTP_ERRORS> decode_base32(std::string_view text)
    {
        std::vector<std::uint8_t> out;
        unsigned int buffer = 0;
        int bits            = 0;

        for (const char c : text)
        {
            if (c == ' ' || c == '=')
            {
                continue;
            }

            const int value = base32_value(c);
            if (value < 0)
            {
                return std::unexpected(TOTP::TOTP_ERRORS::MALFORMED_SECRET);
            }

            buffer = (buffer << BITS_PER_CHAR) | static_cast<unsigned int>(value);
            bits += BITS_PER_CHAR;
            if (bits >= BITS_PER_BYTE)
            {
                bits -= BITS_PER_BYTE;
                out.push_back(static_cast<std::uint8_t>((buffer >> bits) & BYTE_MASK));
            }
        }
        return out;
    }
}  // namespace

namespace TOTP
{
    std::expected<std::vector<std::uint8_t>, TOTP_ERRORS> configured_secret()
    {
        const char* value = std::getenv(SECRET_ENV);
        if (value == nullptr || *value == '\0')
        {
            return std::unexpected(TOTP_ERRORS::NO_SECRET);
        }

        auto secret = decode_base32(value);
        if (!secret)
        {
            return std::unexpected(secret.error());
        }
        if (secret->size() < MIN_SECRET_BYTES)
        {
            return std::unexpected(TOTP_ERRORS::MALFORMED_SECRET);
        }
        return secret;
    }

    std::expected<std::optional<std::int64_t>, TOTP_ERRORS> matching_step(
        const std::vector<std::uint8_t>& secret,
        int code)
    {
        return DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<std::optional<std::int64_t>, TOTP_ERRORS>
            {
                const pqxx::result found =
                    txn.exec(MATCHING_STEP_SQL, pqxx::params{to_hex(secret), code});
                if (found.empty())
                {
                    return std::optional<std::int64_t>{};
                }
                return std::optional<std::int64_t>{found[0][0].as<std::int64_t>()};
            },
            TOTP_ERRORS::QUERY_FAILED,
            TOTP_ERRORS::QUERY_FAILED);
    }
}  // namespace TOTP
