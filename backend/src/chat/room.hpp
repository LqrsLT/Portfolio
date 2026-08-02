#pragma once

#include "chat/guard.hpp"

#include <mutex>
#include <string>
#include <unordered_map>

namespace crow::websocket
{
    struct connection;
}

namespace CHAT
{
    // False when CHAT_ENABLED is set to "false". Read once, on first use.
    bool enabled();

    // Every participant is one websocket, whether they arrived by browser or over
    // ssh. The room cannot tell the difference and does not need to.
    class Room
    {
      public:
        static Room& instance();

        void join(crow::websocket::connection& conn);
        void leave(crow::websocket::connection& conn);
        void say(crow::websocket::connection& conn, const std::string& payload);

        Room(const Room&)            = delete;
        Room& operator=(const Room&) = delete;

      private:
        Room() = default;

        struct Member
        {
            std::string handle;
            Guard guard;
        };

        // Everything below runs with _mtx already held by the caller.
        [[nodiscard]] bool taken(const std::string& handle) const;
        [[nodiscard]] std::string unused_handle() const;
        void broadcast(const std::string& payload,
                       const crow::websocket::connection* skip = nullptr);

        std::unordered_map<crow::websocket::connection*, Member> _members;
        Breaker _breaker;
        std::mutex _mtx;
    };
}  // namespace CHAT
