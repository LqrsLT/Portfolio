#include "admin/auth.hpp"

#include "admin/totp.hpp"
#include "database/database.hpp"
#include "database/transaction.hpp"

#include <pqxx/pqxx>

#include <cstdint>
#include <cstdlib>
#include <format>
#include <fstream>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#include <string>
#include <utility>

namespace
{
    // a month, so a browser that is used weekly stays logged in
    constexpr int SESSION_SECONDS = 60 * 60 * 24 * 30;

    constexpr int TOKEN_BYTES = 32;

    // Enough for a person who mistyped, far too few for a guessing run.
    constexpr int MAX_ATTEMPTS       = 10;
    constexpr int ATTEMPT_WINDOW_MIN = 15;

    // Wrong codes after a right password, per account. Each one is a 3 in a million
    // guess, and every one of them shows up in the log.
    constexpr int MAX_WRONG_CODES       = 5;
    constexpr int WRONG_CODE_WINDOW_MIN = 60;

    // Slow on purpose. Every extra round doubles what a guessing run costs.
    constexpr int BCRYPT_COST = 12;

    constexpr const char* COOKIE_NAME = "admin_session";

    // What a login needs off the row before the lock is let go.
    struct Account
    {
        int id;
        std::string hash;
    };

    // The token is the only secret the browser holds, so it comes from the kernel
    // rather than from anything seeded.
    std::expected<std::string, ADMIN::AUTH_ERRORS> random_token()
    {
        std::ifstream source("/dev/urandom", std::ios::binary);
        if (!source)
        {
            return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
        }

        std::string out;
        out.reserve(static_cast<std::size_t>(TOKEN_BYTES) * 2);
        for (int i = 0; i < TOKEN_BYTES; i += 1)
        {
            const int byte = source.get();
            if (byte == std::char_traits<char>::eof())
            {
                return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
            }
            out += std::format("{:02x}", static_cast<unsigned int>(byte));
        }
        return out;
    }

    std::string env_or_empty(const char* name)
    {
        const char* value = std::getenv(name);
        return value ? std::string(value) : std::string();
    }

    // bcrypt is a second of pi cpu. On the shared connection it would hold the lock
    // every other query waits on, so it gets a connection and a lock of its own.
    std::mutex& slow_mutex()
    {
        static std::mutex mtx;
        return mtx;
    }

    // caller holds slow_mutex
    std::expected<std::reference_wrapper<pqxx::connection>, ADMIN::AUTH_ERRORS> slow_connection()
    {
        static std::unique_ptr<pqxx::connection> conn;

        if (conn && conn->is_open())
        {
            return std::ref(*conn);
        }

        try
        {
            conn = std::make_unique<pqxx::connection>(Database::instance().connection_string());
            return std::ref(*conn);
        }
        catch (const std::exception&)
        {
            conn.reset();
            return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
        }
    }

    // True when the password matches the hash. pgcrypto does the comparing, so no
    // password is ever handled by the backend beyond passing it along.
    std::expected<bool, ADMIN::AUTH_ERRORS> password_matches(const std::string& password,
                                                             const std::string& hash)
    {
        std::lock_guard<std::mutex> lock(slow_mutex());

        auto conn = slow_connection();
        if (!conn)
        {
            return std::unexpected(conn.error());
        }

        try
        {
            pqxx::nontransaction txn(conn->get());
            const pqxx::result answer = txn.exec("SELECT crypt($1::text, $2::text) = $2::text",
                                                 pqxx::params{password, hash});
            return answer[0][0].as<bool>();
        }
        catch (const std::exception&)
        {
            return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
        }
    }

    // Wrong codes for this account inside the window, after dropping the older ones.
    int recent_wrong_codes(pqxx::work& txn, int user_id)
    {
        txn.exec("DELETE FROM admin_code_failures "
                 "WHERE at < now() - ($1 || ' minutes')::interval",
                 pqxx::params{WRONG_CODE_WINDOW_MIN});

        const pqxx::result recent = txn.exec(
            "SELECT COUNT(*) FROM admin_code_failures WHERE user_id = $1", pqxx::params{user_id});
        return recent[0][0].as<int>();
    }

    // Counts a right password with a wrong code, in a transaction of its own so the
    // record commits. Says which of the two errors the caller ends up with.
    ADMIN::AUTH_ERRORS record_wrong_code(int user_id)
    {
        auto locked = DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<bool, ADMIN::AUTH_ERRORS>
            {
                // the row lock keeps the count and the write together without the shared lock
                txn.exec("SELECT 1 FROM admin_users WHERE id = $1 FOR UPDATE",
                         pqxx::params{user_id});
                if (recent_wrong_codes(txn, user_id) >= MAX_WRONG_CODES)
                {
                    return true;
                }
                txn.exec("INSERT INTO admin_code_failures (user_id) VALUES ($1)",
                         pqxx::params{user_id});
                return false;
            },
            ADMIN::AUTH_ERRORS::QUERY_FAILED,
            ADMIN::AUTH_ERRORS::QUERY_FAILED);
        if (!locked)
        {
            return locked.error();
        }
        return *locked ? ADMIN::AUTH_ERRORS::CODE_LOCKED : ADMIN::AUTH_ERRORS::WRONG_CODE;
    }

    // A hash of a value nothing knows. A name that does not exist is compared against
    // it, so a wrong name costs the same second as a wrong password.
    std::expected<std::string, ADMIN::AUTH_ERRORS> decoy_hash()
    {
        static std::string cached;

        std::lock_guard<std::mutex> lock(slow_mutex());
        if (!cached.empty())
        {
            return cached;
        }

        auto conn = slow_connection();
        if (!conn)
        {
            return std::unexpected(conn.error());
        }

        try
        {
            pqxx::nontransaction txn(conn->get());
            const pqxx::result made =
                txn.exec("SELECT crypt(gen_random_uuid()::text, gen_salt('bf', $1::integer))",
                         pqxx::params{BCRYPT_COST});
            cached = made[0][0].as<std::string>();
            return cached;
        }
        catch (const std::exception&)
        {
            return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
        }
    }
}  // namespace

namespace ADMIN
{

    std::expected<bool, AUTH_ERRORS> bootstrap()
    {
        const std::string name     = env_or_empty("ADMIN_USER");
        const std::string password = env_or_empty("ADMIN_PASSWORD");
        if (name.empty() || password.empty())
        {
            return false;
        }

        return DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<bool, AUTH_ERRORS>
            {
                const pqxx::result existing = txn.exec("SELECT id FROM admin_users LIMIT 1");
                if (!existing.empty())
                {
                    return false;
                }

                txn.exec("INSERT INTO admin_users (name, password_hash) "
                         "VALUES ($1, crypt($2, gen_salt('bf', $3::integer)))",
                         pqxx::params{name, password, BCRYPT_COST});
                return true;
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);
    }

    std::expected<Session, AUTH_ERRORS> log_in(const std::string& name,
                                               const std::string& password,
                                               int code,
                                               const std::string& source)
    {
        auto token = random_token();
        if (!token)
        {
            return std::unexpected(token.error());
        }

        // Counted in a transaction of its own, which commits either way. Recording
        // it alongside the check below would roll it back on a wrong password.
        auto allowed = DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<bool, AUTH_ERRORS>
            {
                // anything older than the window can never be counted again, so the
                // table only ever holds the window rather than growing forever
                txn.exec("DELETE FROM admin_login_attempts "
                         "WHERE at < now() - ($1 || ' minutes')::interval",
                         pqxx::params{ATTEMPT_WINDOW_MIN});

                const pqxx::result recent =
                    txn.exec("SELECT COUNT(*) FROM admin_login_attempts "
                             "WHERE source = $1 AND at > now() - ($2 || ' minutes')::interval",
                             pqxx::params{source, ATTEMPT_WINDOW_MIN});
                if (recent[0][0].as<int>() >= MAX_ATTEMPTS)
                {
                    return false;
                }

                // counted before the password is looked at, so a wrong name costs
                // an attempt too
                txn.exec("INSERT INTO admin_login_attempts (source) VALUES ($1)",
                         pqxx::params{source});
                return true;
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);
        if (!allowed)
        {
            return std::unexpected(allowed.error());
        }
        if (!*allowed)
        {
            return std::unexpected(AUTH_ERRORS::RATE_LIMITED);
        }

        // without a usable secret the login is off, never password only
        auto secret = TOTP::configured_secret();
        if (!secret)
        {
            return std::unexpected(AUTH_ERRORS::NOT_CONFIGURED);
        }

        // Only the row lookup runs under the shared lock. The compare below is the
        // slow part and must not hold it.
        auto account = DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<std::optional<Account>, AUTH_ERRORS>
            {
                const pqxx::result found =
                    txn.exec("SELECT id, password_hash FROM admin_users WHERE name = $1",
                             pqxx::params{name});
                if (found.empty())
                {
                    return std::optional<Account>{};
                }
                return std::optional<Account>{
                    Account{.id = found[0][0].as<int>(), .hash = found[0][1].as<std::string>()}
                };
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);
        if (!account)
        {
            return std::unexpected(account.error());
        }

        // An unknown name is compared against the decoy, so it costs the same second
        // a real one does and cannot be picked out by timing.
        std::string hash;
        if (*account)
        {
            hash = (*account)->hash;
        }
        else
        {
            auto decoy = decoy_hash();
            if (!decoy)
            {
                return std::unexpected(decoy.error());
            }
            hash = *decoy;
        }

        auto matched = password_matches(password, hash);
        if (!matched)
        {
            return std::unexpected(matched.error());
        }

        // the hmac runs whatever the password said, so a wrong code costs about what
        // a wrong password does
        auto step = TOTP::matching_step(*secret, code);
        if (!step)
        {
            return std::unexpected(AUTH_ERRORS::QUERY_FAILED);
        }

        if (!*matched || !*account)
        {
            return std::unexpected(AUTH_ERRORS::BAD_CREDENTIALS);
        }

        const int user_id = (*account)->id;
        if (!*step)
        {
            return std::unexpected(record_wrong_code(user_id));
        }

        auto session = DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<Session, AUTH_ERRORS>
            {
                // the row lock keeps the count and the write together without the shared lock
                txn.exec("SELECT 1 FROM admin_users WHERE id = $1 FOR UPDATE",
                         pqxx::params{user_id});

                // a right code does not get past the cap either, or the cap
                // would only slow a guesser down
                if (recent_wrong_codes(txn, user_id) >= MAX_WRONG_CODES)
                {
                    return std::unexpected(AUTH_ERRORS::CODE_LOCKED);
                }

                // Spends the step. Two requests racing with one code cannot both
                // pass this, the second finds the step no longer newer.
                const pqxx::result spent =
                    txn.exec("UPDATE admin_users SET totp_last_step = $1 "
                             "WHERE id = $2 AND (totp_last_step IS NULL OR totp_last_step < $1)",
                             pqxx::params{**step, user_id});
                if (spent.affected_rows() == 0)
                {
                    return std::unexpected(AUTH_ERRORS::WRONG_CODE);
                }

                txn.exec("INSERT INTO admin_sessions (token_hash, user_id, expires_at) "
                         "VALUES (encode(digest($1, 'sha256'), 'hex'), $2, "
                         "now() + ($3 || ' seconds')::interval)",
                         pqxx::params{*token, (*account)->id, SESSION_SECONDS});

                // a successful login clears the count, so normal use never trips it
                txn.exec("DELETE FROM admin_login_attempts WHERE source = $1",
                         pqxx::params{source});
                txn.exec("DELETE FROM admin_code_failures WHERE user_id = $1",
                         pqxx::params{user_id});

                return Session{.token = *token, .lifetime_seconds = SESSION_SECONDS};
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);

        // a spent code counts as a wrong one, it is someone replaying what they saw
        if (!session && session.error() == AUTH_ERRORS::WRONG_CODE)
        {
            return std::unexpected(record_wrong_code(user_id));
        }
        return session;
    }

    std::expected<std::string, AUTH_ERRORS> whoami(const std::string& token)
    {
        if (token.empty())
        {
            return std::unexpected(AUTH_ERRORS::NO_SESSION);
        }

        return DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<std::string, AUTH_ERRORS>
            {
                txn.exec("DELETE FROM admin_sessions WHERE expires_at < now()");

                const pqxx::result found =
                    txn.exec("SELECT u.name FROM admin_sessions s "
                             "JOIN admin_users u ON u.id = s.user_id "
                             "WHERE s.token_hash = encode(digest($1, 'sha256'), 'hex') "
                             "AND s.expires_at > now()",
                             pqxx::params{token});
                if (found.empty())
                {
                    return std::unexpected(AUTH_ERRORS::NO_SESSION);
                }
                return found[0][0].as<std::string>();
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);
    }

    std::expected<void, AUTH_ERRORS> log_out(const std::string& token)
    {
        if (token.empty())
        {
            return {};
        }

        return DATABASE::in_transaction(
            [&](pqxx::work& txn) -> std::expected<void, AUTH_ERRORS>
            {
                txn.exec("DELETE FROM admin_sessions "
                         "WHERE token_hash = encode(digest($1, 'sha256'), 'hex')",
                         pqxx::params{token});
                return {};
            },
            AUTH_ERRORS::QUERY_FAILED,
            AUTH_ERRORS::QUERY_FAILED);
    }

    std::string token_from_cookies(const std::string& header)
    {
        const std::string needle = std::string(COOKIE_NAME) + "=";

        std::size_t at = header.find(needle);
        while (at != std::string::npos)
        {
            // only a real start of a pair, so admin_session does not match
            // xadmin_session
            const bool starts = at == 0 || header[at - 1] == ' ' || header[at - 1] == ';';
            if (starts)
            {
                const std::size_t from = at + needle.size();
                const std::size_t to   = header.find(';', from);
                return header.substr(from, to == std::string::npos ? std::string::npos : to - from);
            }
            at = header.find(needle, at + 1);
        }
        return {};
    }

    std::string cookie_for(const Session& session)
    {
        // HttpOnly keeps it away from any script, SameSite=Strict means a link from
        // another site cannot ride it, Secure means it only travels over https
        return std::string(COOKIE_NAME) + "=" + session.token
               + "; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age="
               + std::to_string(session.lifetime_seconds);
    }

    std::string expired_cookie()
    {
        return std::string(COOKIE_NAME) + "=; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=0";
    }

}  // namespace ADMIN
