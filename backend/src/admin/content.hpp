#pragma once

#include <nlohmann/json.hpp>

#include <expected>
#include <string>

namespace ADMIN
{
    enum class CONTENT_ERRORS
    {
        INVALID_INPUT,
        NOT_FOUND,
        QUERY_FAILED
    };

    // Saves a whole project in one transaction: its fields, its skill tags and its
    // links. Creating and editing are the same call, keyed on the slug.
    std::expected<nlohmann::json, CONTENT_ERRORS> save_project(const nlohmann::json& body);

    std::expected<nlohmann::json, CONTENT_ERRORS> delete_project(const std::string& slug);
}  // namespace ADMIN
