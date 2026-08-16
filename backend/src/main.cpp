#include "admin/auth.hpp"
#include "admin/content.hpp"
#include "chat/room.hpp"
#include "crow.h"
#include "database/queries.hpp"
#include "host/host.hpp"
#include "http/proxy.hpp"

namespace
{
    constexpr int PORT = 5000;

    // A message caps at 200 characters, so this only has to hold that plus the
    // json around it. Anything larger is not a message from our own clients.
    constexpr std::uint64_t MAX_CHAT_FRAME = 1024;

    constexpr const char* CLOSED_BODY = R"({"type":"notice","text":"the room is closed."})";

    constexpr int HTTP_OK           = 200;
    constexpr int HTTP_BAD_REQUEST  = 400;
    constexpr int HTTP_UNAUTHORISED = 401;
    constexpr int HTTP_NOT_FOUND    = 404;
    constexpr int HTTP_TOO_MANY     = 429;
    constexpr int HTTP_SERVER_ERROR = 500;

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
        case ADMIN::AUTH_ERRORS::NO_SESSION:
            return json_response(HTTP_UNAUTHORISED, R"({"error":"not signed in"})");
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

    CROW_ROUTE(app, "/")([]() { return "Portfolio API is running"; });

    CROW_ROUTE(app, "/api/about")([]() { return to_response(QUERIES::about()); });

    CROW_ROUTE(app, "/api/skills")([]() { return to_response(QUERIES::skills()); });

    CROW_ROUTE(app, "/api/projects")([]() { return to_response(QUERIES::projects()); });

    CROW_ROUTE(app, "/api/cv")([]() { return to_response(QUERIES::cv()); });

    CROW_ROUTE(app, "/api/host")([]() { return to_response(HOST::stats()); });

    // One room, shared by the browser terminal and every ssh session. Each of
    // them is just another socket here.
    CROW_WEBSOCKET_ROUTE(app, "/api/chat")
        .max_payload(MAX_CHAT_FRAME)
        .onopen(
            [](crow::websocket::connection& conn)
            {
                if (!CHAT::enabled())
                {
                    conn.send_text(CLOSED_BODY);
                    conn.close("chat disabled");
                    return;
                }
                CHAT::Room::instance().join(conn);
            })
        .onmessage(
            [](crow::websocket::connection& conn, const std::string& data, bool is_binary)
            {
                if (!is_binary)
                {
                    CHAT::Room::instance().say(conn, data);
                }
            })
        .onclose([](crow::websocket::connection& conn, const std::string&, uint16_t)
                 { CHAT::Room::instance().leave(conn); });
    CROW_ROUTE(app, "/api/admin/login")
        .methods(crow::HTTPMethod::Post)(
            [](const crow::request& req)
            {
                const auto body = nlohmann::json::parse(req.body, nullptr, false);
                if (body.is_discarded() || !body.is_object() || !body.contains("name")
                    || !body.contains("password") || !body["name"].is_string()
                    || !body["password"].is_string())
                {
                    return json_response(HTTP_BAD_REQUEST, R"({"error":"invalid input"})");
                }

                // the forwarded address only when the proxy is the one that sent it,
                // or the limit could be walked around by rotating the header
                const std::string source =
                    PROXY::client_address(req.remote_ip_address, req.get_header_value("X-Real-IP"));

                auto session = ADMIN::log_in(body["name"].get<std::string>(),
                                             body["password"].get<std::string>(),
                                             source.substr(0, 64));
                if (!session)
                {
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
