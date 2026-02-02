#include <map>
#include <nlohmann/json.hpp>
#include <string>
#include "crow.h"

using json = nlohmann::json;

crow::response projects() {
    std::map<std::string, int> m{{"CPU", 10}, {"GPU", 15}, {"RAM", 20}};

    return crow::response(json(m).dump());
}
