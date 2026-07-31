#include "crow.h"
#include "database/queries.hpp"

namespace
{
    constexpr int PORT              = 5000;
    constexpr int HTTP_NOT_FOUND    = 404;
    constexpr int HTTP_SERVER_ERROR = 500;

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

    // Errors stop here. The client gets a status and a neutral body, the reason
    // goes to the log only.
    crow::response to_response(const std::expected<nlohmann::json, DB_ERRORS>& result)
    {
        if (result)
        {
            crow::response res(result->dump());
            res.add_header("Content-Type", "application/json");
            return res;
        }

        const int status =
            result.error() == DB_ERRORS::NO_ROWS ? HTTP_NOT_FOUND : HTTP_SERVER_ERROR;
        CROW_LOG_ERROR << "database error: " << error_name(result.error());

        crow::response res(status, R"({"error":"request failed"})");
        res.add_header("Content-Type", "application/json");
        return res;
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

    app.port(PORT).multithreaded().run();
}
