#pragma once

#include <cstdint>
#include <expected>
#include <optional>
#include <vector>

// Six digit codes from an authenticator app, RFC 6238 with SHA1 and 30 second steps.
// pgcrypto does the hmac, this side only decodes the secret and asks.
namespace TOTP
{
    enum class TOTP_ERRORS
    {
        NO_SECRET,
        MALFORMED_SECRET,
        QUERY_FAILED
    };

    // The site's secret from ADMIN_TOTP_SECRET, decoded and long enough to trust.
    // Case, spaces and '=' padding in it are ignored.
    std::expected<std::vector<std::uint8_t>, TOTP_ERRORS> configured_secret();

    // The step whose code is this one, looked for in the current step and one
    // either side by the database's clock. Empty when none of them match.
    std::expected<std::optional<std::int64_t>, TOTP_ERRORS> matching_step(
        const std::vector<std::uint8_t>& secret,
        int code);
}  // namespace TOTP
