#pragma once

#include <expected>
#include <string>

namespace ADMIN
{
    enum class AUTH_ERRORS
    {
        BAD_CREDENTIALS,
        // the password was right and the code was not, or it was already spent
        WRONG_CODE,
        // too many wrong codes after a right password, the account is shut for now
        CODE_LOCKED,
        RATE_LIMITED,
        NO_SESSION,
        // no usable ADMIN_TOTP_SECRET, so nobody can log in
        NOT_CONFIGURED,
        QUERY_FAILED
    };

    // A login hands back the raw token once. Only its digest is stored, so this is
    // the only moment the value exists outside the caller's cookie.
    struct Session
    {
        std::string token;
        int lifetime_seconds;
    };

    // Makes the first account from ADMIN_USER and ADMIN_PASSWORD when there is none.
    // Does nothing when either is unset or an account already exists.
    std::expected<bool, AUTH_ERRORS> bootstrap();

    // The code is the six digits from the authenticator app, already checked to be
    // six digits by the caller.
    std::expected<Session, AUTH_ERRORS> log_in(const std::string& name,
                                               const std::string& password,
                                               int code,
                                               const std::string& source);

    std::expected<std::string, AUTH_ERRORS> whoami(const std::string& token);

    std::expected<void, AUTH_ERRORS> log_out(const std::string& token);

    // Reads the admin cookie out of a Cookie header. Empty when it is not there.
    std::string token_from_cookies(const std::string& header);

    std::string cookie_for(const Session& session);

    std::string expired_cookie();
}  // namespace ADMIN
