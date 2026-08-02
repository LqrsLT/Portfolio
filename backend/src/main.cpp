#include "chat/room.hpp"
#include "crow.h"
#include "database/queries.hpp"
#include "host/host.hpp"

namespace
{
    constexpr int PORT = 5000;

    // A message caps at 200 characters, so this only has to hold that plus the
    // json around it. Anything larger is not a message from our own clients.
    constexpr std::uint64_t MAX_CHAT_FRAME = 1024;

    constexpr const char* CLOSED_BODY = R"({"type":"notice","text":"the room is closed."})";
    constexpr int HTTP_OK             = 200;
    constexpr int HTTP_NOT_FOUND      = 404;
    constexpr int HTTP_SERVER_ERROR   = 500;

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
}  // namespace

int main()
{
    crow::SimpleApp app;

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

    app.port(PORT).multithreaded().run();
}
