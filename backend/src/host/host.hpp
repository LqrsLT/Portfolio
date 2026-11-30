#pragma once

#include <nlohmann/json.hpp>

#include <expected>

// What the machine says about itself. No database, no http, just /proc and /sys.
namespace HOST
{
    enum class HOST_ERRORS
    {
        UNREADABLE
    };

    // Fails only when the kernel's own files are missing, which on Linux means
    // something is very wrong. Optional facts come back as null instead.
    std::expected<nlohmann::json, HOST_ERRORS> stats();
}  // namespace HOST
