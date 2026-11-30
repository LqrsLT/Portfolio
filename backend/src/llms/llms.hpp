#pragma once

#include "database/database.hpp"

#include <nlohmann/json.hpp>

#include <expected>
#include <string>

// The site as plain markdown at /llms.txt, for readers that do not run javascript.
// Built from the same queries as the api, so it cannot drift from the page.
namespace LLMS
{
    std::expected<std::string, DB_ERRORS> render();

    // Split out from render so the formatting can be checked without a database.
    std::string to_markdown(const nlohmann::json& about,
                            const nlohmann::json& projects,
                            const nlohmann::json& skills,
                            const nlohmann::json& cv);
}  // namespace LLMS
