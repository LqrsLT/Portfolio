#pragma once

#include <string>

namespace PROXY
{
    // Who the request really came from, for anything counted per caller. Any client
    // can send X-Real-IP, so it is only believed when the peer is the proxy.
    std::string client_address(const std::string& peer, const std::string& forwarded);

    // True when this peer is the proxy named by TRUSTED_PROXY. Unset or unresolvable
    // means nobody is trusted.
    bool is_trusted(const std::string& peer);
}  // namespace PROXY
