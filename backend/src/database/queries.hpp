#pragma once

#include "database/database.hpp"

#include <nlohmann/json.hpp>

#include <expected>

// Read-only content queries. They build json and know nothing about http.
namespace QUERIES
{
    std::expected<nlohmann::json, DB_ERRORS> about();
    std::expected<nlohmann::json, DB_ERRORS> skills();
    std::expected<nlohmann::json, DB_ERRORS> projects();
    std::expected<nlohmann::json, DB_ERRORS> cv();
}  // namespace QUERIES
