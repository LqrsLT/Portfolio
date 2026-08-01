#include "admin/auth.hpp"

#include "database/database.hpp"

#include <pqxx/pqxx>

#include <cstdlib>
#include <format>
#include <fstream>
#include <mutex>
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

    constexpr const char* COOKIE_NAME = "admin_session";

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

    // Same shape as the read side: one lock, one connection, pqxx exceptions caught
    // here and nowhere above.
    template <typename Fn>
    auto in_transaction(Fn&& build) -> decltype(build(std::declval<pqxx::work&>()))
    {
        using Result = decltype(build(std::declval<pqxx::work&>()));

        Database& db = Database::instance();
        std::lock_guard<std::mutex> lock(db.mutex());

        auto conn = db.connection();
        if (!conn)
        {
            return std::unexpected(ADMIN::AUTH_ERRORS::QUERY_FAILED);
        }

        try
        {
            pqxx::work txn(conn->get());
            Result result = std::forward<Fn>(build)(txn);
            if (result)
            {
                txn.commit();
            }
            return result;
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

        return in_transaction(
            [&](pqxx::work& txn) -> std::expected<bool, AUTH_ERRORS>
            {
                const pqxx::result existing = txn.exec("SELECT id FROM admin_users LIMIT 1");
                if (!existing.empty())
                {
                    return false;
                }

                txn.exec("INSERT INTO admin_users (name, password_hash) "
                         "VALUES ($1, crypt($2, gen_salt('bf', 12)))",
                         pqxx::params{name, password});
                return true;
            });
    }

    std::expected<Session, AUTH_ERRORS> log_in(const std::string& name,
                                               const std::string& password,
                                               const std::string& source)
    {
        auto token = random_token();
        if (!token)
        {
            return std::unexpected(token.error());
        }

        // Counted in a transaction of its own, which commits either way. Recording
        // it alongside the check below would roll it back on a wrong password.
        auto allowed = in_transaction(
            [&](pqxx::work& txn) -> std::expected<bool, AUTH_ERRORS>
            {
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
            });
        if (!allowed)
        {
            return std::unexpected(allowed.error());
        }
        if (!*allowed)
        {
            return std::unexpected(AUTH_ERRORS::RATE_LIMITED);
        }

        return in_transaction(
            [&](pqxx::work& txn) -> std::expected<Session, AUTH_ERRORS>
            {
                // bcrypt compares in the database, and the query returns nothing at
                // all when either the name or the password is wrong
                const pqxx::result found =
                    txn.exec("SELECT id FROM admin_users "
                             "WHERE name = $1 AND password_hash = crypt($2, password_hash)",
                             pqxx::params{name, password});
                if (found.empty())
                {
                    return std::unexpected(AUTH_ERRORS::BAD_CREDENTIALS);
                }

                txn.exec("INSERT INTO admin_sessions (token_hash, user_id, expires_at) "
                         "VALUES (encode(digest($1, 'sha256'), 'hex'), $2, "
                         "now() + ($3 || ' seconds')::interval)",
                         pqxx::params{*token, found[0][0].as<int>(), SESSION_SECONDS});

                // a successful login clears the count, so normal use never trips it
                txn.exec("DELETE FROM admin_login_attempts WHERE source = $1",
                         pqxx::params{source});

                return Session{.token = *token, .lifetime_seconds = SESSION_SECONDS};
            });
    }

    std::expected<std::string, AUTH_ERRORS> whoami(const std::string& token)
    {
        if (token.empty())
        {
            return std::unexpected(AUTH_ERRORS::NO_SESSION);
        }

        return in_transaction(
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
            });
    }

    std::expected<void, AUTH_ERRORS> log_out(const std::string& token)
    {
        if (token.empty())
        {
            return {};
        }

        return in_transaction(
            [&](pqxx::work& txn) -> std::expected<void, AUTH_ERRORS>
            {
                txn.exec("DELETE FROM admin_sessions "
                         "WHERE token_hash = encode(digest($1, 'sha256'), 'hex')",
                         pqxx::params{token});
                return {};
            });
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
