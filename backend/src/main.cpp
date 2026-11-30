#include "admin/auth.hpp"
#include "admin/content.hpp"
#include "admin/totp.hpp"
#include "crow.h"
#include "database/queries.hpp"
#include "host/host.hpp"
#include "http/proxy.hpp"
#include "llms/llms.hpp"

#include <cstddef>
#include <optional>
#include <string>

namespace
{
    constexpr int PORT = 5000;

    constexpr int HTTP_OK           = 200;
    constexpr int HTTP_BAD_REQUEST  = 400;
    constexpr int HTTP_UNAUTHORISED = 401;
    constexpr int HTTP_NOT_FOUND    = 404;
    constexpr int HTTP_TOO_MANY     = 429;
    constexpr int HTTP_SERVER_ERROR = 500;

    constexpr std::size_t CODE_DIGITS = 6;

    // the longest source the attempt tables hold
    constexpr std::size_t SOURCE_CHARS = 64;

    constexpr const char* ERROR_BODY = R"({"error":"request failed"})";

    const char* error_name(DB_ERRORS error)
    {
        switch (error)
        {
        case DB_ERRORS::CONNECTION_FAILED:
            return "connection failed";
        case DB_ERRORS::NO_ROWS:
            return "no data";
        case DB_ERRORS::QUERY_FAILED:
        default:
            return "query failed";
        }
    }

    crow::response json_response(int status, const std::string& body)
    {
        crow::response res(status, body);
        res.add_header("Content-Type", "application/json");
        return res;
    }

    // Errors stop here. The client gets a status and a neutral body, the reason
    // goes to the log only.
    crow::response to_response(const std::expected<nlohmann::json, DB_ERRORS>& result)
    {
        if (result)
        {
            return json_response(HTTP_OK, result->dump());
        }

        const int status =
            result.error() == DB_ERRORS::NO_ROWS ? HTTP_NOT_FOUND : HTTP_SERVER_ERROR;
        CROW_LOG_ERROR << "database error: " << error_name(result.error());

        return json_response(status, ERROR_BODY);
    }

    crow::response to_response(const std::expected<nlohmann::json, HOST::HOST_ERRORS>& result)
    {
        if (result)
        {
            return json_response(HTTP_OK, result->dump());
        }

        CROW_LOG_ERROR << "host error: could not read the machine's own files";
        return json_response(HTTP_SERVER_ERROR, ERROR_BODY);
    }

    // Admin replies say as little as the caller needs. A wrong name and a wrong
    // password are the same answer, so neither can be probed for.
    crow::response admin_error(ADMIN::AUTH_ERRORS error)
    {
        switch (error)
        {
        case ADMIN::AUTH_ERRORS::RATE_LIMITED:
            return json_response(HTTP_TOO_MANY, R"({"error":"too many attempts"})");
        case ADMIN::AUTH_ERRORS::BAD_CREDENTIALS:
        case ADMIN::AUTH_ERRORS::WRONG_CODE:
        case ADMIN::AUTH_ERRORS::CODE_LOCKED:
        case ADMIN::AUTH_ERRORS::NO_SESSION:
            return json_response(HTTP_UNAUTHORISED, R"({"error":"not signed in"})");
        case ADMIN::AUTH_ERRORS::NOT_CONFIGURED:
            CROW_LOG_ERROR << "admin login is off: ADMIN_TOTP_SECRET is missing or malformed";
            return json_response(HTTP_SERVER_ERROR, ERROR_BODY);
        case ADMIN::AUTH_ERRORS::QUERY_FAILED:
        default:
            CROW_LOG_ERROR << "admin auth failed";
            return json_response(HTTP_SERVER_ERROR, ERROR_BODY);
        }
    }

    crow::response admin_error(ADMIN::CONTENT_ERRORS error)
    {
        switch (error)
        {
        case ADMIN::CONTENT_ERRORS::INVALID_INPUT:
            return json_response(HTTP_BAD_REQUEST, R"({"error":"invalid input"})");
        case ADMIN::CONTENT_ERRORS::NOT_FOUND:
            return json_response(HTTP_NOT_FOUND, R"({"error":"no such project"})");
        case ADMIN::CONTENT_ERRORS::QUERY_FAILED:
        default:
            CROW_LOG_ERROR << "admin write failed";
            return json_response(HTTP_SERVER_ERROR, ERROR_BODY);
        }
    }

    // Exactly six ascii digits. Anything else is a malformed request, not a wrong code.
    std::optional<int> code_from(const nlohmann::json& value)
    {
        if (!value.is_string())
        {
            return std::nullopt;
        }
        const auto& text = value.get_ref<const std::string&>();
        if (text.size() != CODE_DIGITS)
        {
            return std::nullopt;
        }

        int code = 0;
        for (const char c : text)
        {
            if (c < '0' || c > '9')
            {
                return std::nullopt;
            }
            code = code * 10 + (c - '0');
        }
        return code;
    }

    // Every write goes through here first. No session, no work done.
    std::expected<std::string, ADMIN::AUTH_ERRORS> signed_in(const crow::request& req)
    {
        return ADMIN::whoami(ADMIN::token_from_cookies(req.get_header_value("Cookie")));
    }
}  // namespace

int main()
{
    crow::SimpleApp app;

    if (auto made = ADMIN::bootstrap(); made && *made)
    {
        CROW_LOG_INFO << "created the first admin account from the environment";
    }

    if (!TOTP::configured_secret())
    {
        CROW_LOG_ERROR << "ADMIN_TOTP_SECRET is missing or malformed, admin login is off";
    }

    CROW_ROUTE(app, "/")([]() { return "Portfolio API is running"; });

    CROW_ROUTE(app, "/api/about")([]() { return to_response(QUERIES::about()); });

    CROW_ROUTE(app, "/api/skills")([]() { return to_response(QUERIES::skills()); });

    CROW_ROUTE(app, "/api/projects")([]() { return to_response(QUERIES::projects()); });

    CROW_ROUTE(app, "/api/cv")([]() { return to_response(QUERIES::cv()); });

    // nginx serves this at /llms.txt
    CROW_ROUTE(app, "/api/llms.txt")(
        []()
        {
            auto text = LLMS::render();
            if (!text)
            {
                CROW_LOG_ERROR << "llms.txt: " << error_name(text.error());
                return crow::response(HTTP_SERVER_ERROR, "could not build this right now\n");
            }
            crow::response res(HTTP_OK, *text);
            res.add_header("Content-Type", "text/markdown; charset=utf-8");
            return res;
        });

    CROW_ROUTE(app, "/api/host")([]() { return to_response(HOST::stats()); });

    CROW_ROUTE(app, "/api/admin/login")
        .methods(crow::HTTPMethod::Post)(
            [](const crow::request& req)
            {
                const auto body = nlohmann::json::parse(req.body, nullptr, false);
                if (body.is_discarded() || !body.is_object() || !body.contains("name")
                    || !body.contains("password") || !body.contains("code")
                    || !body["name"].is_string() || !body["password"].is_string())
                {
                    return json_response(HTTP_BAD_REQUEST, R"({"error":"invalid input"})");
                }

                const std::optional<int> code = code_from(body["code"]);
                if (!code)
                {
                    return json_response(HTTP_BAD_REQUEST, R"({"error":"invalid input"})");
                }

                // the forwarded address only when the proxy is the one that sent it,
                // or the limit could be walked around by rotating the header
                const std::string source =
                    PROXY::client_address(req.remote_ip_address, req.get_header_value("X-Real-IP"));

                const std::string short_source = source.substr(0, SOURCE_CHARS);

                auto session = ADMIN::log_in(body["name"].get<std::string>(),
                                             body["password"].get<std::string>(),
                                             *code,
                                             short_source);
                if (!session)
                {
                    // the password is out when this happens, so it gets a warning
                    if (session.error() == ADMIN::AUTH_ERRORS::WRONG_CODE)
                    {
                        CROW_LOG_WARNING << "admin login: right password, wrong code, from "
                                         << short_source;
                    }
                    else if (session.error() == ADMIN::AUTH_ERRORS::CODE_LOCKED)
                    {
                        CROW_LOG_WARNING << "admin login: right password refused, too many "
                                            "wrong codes this hour, from "
                                         << short_source;
                    }
                    return admin_error(session.error());
                }

                crow::response res = json_response(HTTP_OK, R"({"ok":true})");
                res.add_header("Set-Cookie", ADMIN::cookie_for(*session));
                return res;
            });

    CROW_ROUTE(app, "/api/admin/logout")
        .methods(crow::HTTPMethod::Post)(
            [](const crow::request& req)
            {
                const auto result =
                    ADMIN::log_out(ADMIN::token_from_cookies(req.get_header_value("Cookie")));
                if (!result)
                {
                    return admin_error(result.error());
                }

                crow::response res = json_response(HTTP_OK, R"({"ok":true})");
                res.add_header("Set-Cookie", ADMIN::expired_cookie());
                return res;
            });

    CROW_ROUTE(app, "/api/admin/me")(
        [](const crow::request& req)
        {
            auto who = signed_in(req);
            if (!who)
            {
                return admin_error(who.error());
            }
            return json_response(HTTP_OK,
                                 nlohmann::json{
                                     {"name", *who}
            }
                                     .dump());
        });

    CROW_ROUTE(app, "/api/admin/projects")
        .methods(crow::HTTPMethod::Post)(
            [](const crow::request& req)
            {
                auto who = signed_in(req);
                if (!who)
                {
                    return admin_error(who.error());
                }

                const auto body = nlohmann::json::parse(req.body, nullptr, false);
                if (body.is_discarded())
                {
                    return json_response(HTTP_BAD_REQUEST, R"({"error":"invalid input"})");
                }

                auto saved = ADMIN::save_project(body);
                if (!saved)
                {
                    return admin_error(saved.error());
                }
                return json_response(HTTP_OK, saved->dump());
            });

    CROW_ROUTE(app, "/api/admin/projects/<string>")
        .methods(crow::HTTPMethod::Delete)(
            [](const crow::request& req, const std::string& slug)
            {
                auto who = signed_in(req);
                if (!who)
                {
                    return admin_error(who.error());
                }

                auto gone = ADMIN::delete_project(slug);
                if (!gone)
                {
                    return admin_error(gone.error());
                }
                return json_response(HTTP_OK, gone->dump());
            });

    app.port(PORT).multithreaded().run();
}
