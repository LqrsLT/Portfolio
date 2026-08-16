#include "http/proxy.hpp"

#include <netdb.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cstdlib>
#include <mutex>
#include <string>
#include <sys/socket.h>
#include <vector>

namespace
{
    // A container's address changes when it is recreated, so the name is resolved
    // again once the cache is this old rather than pinned at start.
    constexpr int RESOLVE_CACHE_SECONDS = 60;

    constexpr const char* TRUSTED_PROXY_ENV = "TRUSTED_PROXY";

    // Crow reports a v4 peer over a v6 socket in this form.
    constexpr const char* V4_IN_V6_PREFIX = "::ffff:";

    std::string without_v6_prefix(const std::string& address)
    {
        if (address.starts_with(V4_IN_V6_PREFIX))
        {
            return address.substr(std::string(V4_IN_V6_PREFIX).size());
        }
        return address;
    }

    std::vector<std::string> resolve(const std::string& name)
    {
        addrinfo hints{};
        hints.ai_family   = AF_UNSPEC;
        hints.ai_socktype = SOCK_STREAM;

        addrinfo* found = nullptr;
        if (getaddrinfo(name.c_str(), nullptr, &hints, &found) != 0)
        {
            return {};
        }

        std::vector<std::string> addresses;
        for (const addrinfo* at = found; at != nullptr; at = at->ai_next)
        {
            std::array<char, NI_MAXHOST> text{};
            const int named = getnameinfo(
                at->ai_addr, at->ai_addrlen, text.data(), text.size(), nullptr, 0, NI_NUMERICHOST);
            if (named == 0)
            {
                addresses.emplace_back(text.data());
            }
        }
        freeaddrinfo(found);
        return addresses;
    }

    std::vector<std::string> trusted_addresses()
    {
        static std::mutex mtx;
        static std::vector<std::string> cached;
        static std::chrono::steady_clock::time_point resolved_at;

        const char* name = std::getenv(TRUSTED_PROXY_ENV);
        if (name == nullptr || *name == '\0')
        {
            return {};
        }

        const auto now = std::chrono::steady_clock::now();
        std::lock_guard<std::mutex> lock(mtx);

        const bool stale = resolved_at == std::chrono::steady_clock::time_point{}
                           || now - resolved_at >= std::chrono::seconds(RESOLVE_CACHE_SECONDS);
        if (stale)
        {
            cached      = resolve(name);
            resolved_at = now;
        }
        return cached;
    }
}  // namespace

namespace PROXY
{

    bool is_trusted(const std::string& peer)
    {
        if (peer.empty())
        {
            return false;
        }

        const std::string plain                = without_v6_prefix(peer);
        const std::vector<std::string> trusted = trusted_addresses();

        return std::any_of(trusted.begin(),
                           trusted.end(),
                           [&](const std::string& one) { return without_v6_prefix(one) == plain; });
    }

    std::string client_address(const std::string& peer, const std::string& forwarded)
    {
        if (!forwarded.empty() && is_trusted(peer))
        {
            return forwarded;
        }
        return peer;
    }

}  // namespace PROXY
