#include "crow.h"
#include <sqlite3.h>
#include <map>
#include <string>
#include <iostream>
#include <nlohmann/json.hpp>
#include <pqxx/pqxx>

using json = nlohmann::json;

int main() {
    crow::SimpleApp app;

    std::map<std::string, int> m{{"CPU", 10}, {"GPU", 15}, {"RAM", 20}};

    CROW_ROUTE(app, "/")([&](){
        return crow::response(json(m).dump());
    });

    app.port(3000).multithreaded().run();
}