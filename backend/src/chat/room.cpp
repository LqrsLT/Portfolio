#include "chat/room.hpp"

#include "chat/handle.hpp"
#include "crow.h"

#include <nlohmann/json.hpp>

#include <algorithm>
#include <cstddef>
#include <cstdlib>
#include <string_view>

using json = nlohmann::json;

namespace
{
    // 225 name pairs against a room of at most a few dozen, so a collision is rare
    // and a few retries settle it.
    constexpr int HANDLE_ATTEMPTS = 8;

    // Bounds the memory and the cost of a broadcast. Far above anything this site
    // will see, and a flood is the breaker's job, not this one's.
    constexpr std::size_t MAX_MEMBERS = 200;

    std::string welcome_payload(const std::string& handle, std::size_t present)
    {
        return json{
            {"type",    "welcome"},
            {"handle",  handle   },
            {"present", present  }
        }
            .dump();
    }

    std::string presence_payload(std::size_t present)
    {
        return json{
            {"type",    "presence"},
            {"present", present   }
        }
            .dump();
    }

    std::string said_payload(const std::string& handle, const std::string& text)
    {
        return json{
            {"type",   "said"},
            {"handle", handle},
            {"text",   text  }
        }
            .dump();
    }

    std::string notice_payload(const std::string& text)
    {
        return json{
            {"type", "notice"},
            {"text", text    }
        }
            .dump();
    }
}  // namespace

namespace CHAT
{
    bool enabled()
    {
        static const bool on = []
        {
            const char* raw = std::getenv("CHAT_ENABLED");
            return raw == nullptr || std::string_view(raw) != "false";
        }();
        return on;
    }

    Room& Room::instance()
    {
        static Room room;
        return room;
    }

    bool Room::taken(const std::string& handle) const
    {
        return std::ranges::any_of(
            _members, [&handle](const auto& entry) { return entry.second.handle == handle; });
    }

    std::string Room::unused_handle() const
    {
        for (int attempt = 0; attempt < HANDLE_ATTEMPTS; ++attempt)
        {
            std::string candidate = make_handle();
            if (!taken(candidate))
            {
                return candidate;
            }
        }
        return make_handle() + "-" + std::to_string(_members.size());
    }

    void Room::broadcast(const std::string& payload, const crow::websocket::connection* skip)
    {
        for (auto& [conn, member] : _members)
        {
            if (conn != skip)
            {
                conn->send_text(payload);
            }
        }
    }

    void Room::join(crow::websocket::connection& conn)
    {
        bool admitted = false;
        {
            const std::lock_guard lock(_mtx);
            if (_members.size() < MAX_MEMBERS)
            {
                const std::string handle = unused_handle();
                _members.insert_or_assign(&conn, Member{handle, Guard{Clock::now()}});

                // The joiner gets its count in the welcome, so the presence that
                // follows goes to everyone else, not twice to one socket.
                conn.send_text(welcome_payload(handle, _members.size()));
                broadcast(presence_payload(_members.size()), &conn);
                admitted = true;
            }
        }

        // Closing can run the close handler on this thread, which would want the
        // lock held above, so it happens once that is released.
        if (!admitted)
        {
            conn.send_text(notice_payload("the room is full right now."));
            conn.close("room full");
        }
    }

    void Room::leave(crow::websocket::connection& conn)
    {
        const std::lock_guard lock(_mtx);

        if (_members.erase(&conn) == 0)
        {
            return;
        }
        broadcast(presence_payload(_members.size()));
    }

    void Room::say(crow::websocket::connection& conn, const std::string& payload)
    {
        const auto now = Clock::now();
        const std::lock_guard lock(_mtx);

        const auto found = _members.find(&conn);
        if (found == _members.end())
        {
            return;
        }

        // Anything arriving here is untrusted, so a malformed frame is dropped
        // rather than parsed into a throw.
        const auto parsed = json::parse(payload, nullptr, false);
        if (parsed.is_discarded() || !parsed.is_object() || parsed.value("type", "") != "say")
        {
            return;
        }

        const auto field = parsed.find("text");
        if (field == parsed.end() || !field->is_string())
        {
            return;
        }

        if (_breaker.muted(now))
        {
            conn.send_text(notice_payload(refusal(SAY_ERRORS::ROOM_MUTED)));
            return;
        }

        const auto admitted = found->second.guard.admit(field->get<std::string>(), now);
        if (!admitted)
        {
            conn.send_text(notice_payload(refusal(admitted.error())));
            return;
        }

        if (_breaker.record(now))
        {
            broadcast(notice_payload("too much at once. the room is quiet for ten minutes."));
            return;
        }

        broadcast(said_payload(found->second.handle, *admitted));
    }
}  // namespace CHAT
