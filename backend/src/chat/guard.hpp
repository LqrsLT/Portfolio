#pragma once

#include <chrono>
#include <expected>
#include <string>

namespace CHAT
{
    using Clock     = std::chrono::steady_clock;
    using TimePoint = Clock::time_point;

    enum class SAY_ERRORS
    {
        EMPTY,
        TOO_LONG,
        NOT_ASCII,
        REPEATED,
        TOO_FAST,
        ROOM_MUTED
    };

    // What the sender is told. Neutral, and never mentions the limits it hit.
    const char* refusal(SAY_ERRORS error);

    // One per connection. Holds the token bucket and the last thing this sender
    // said, so a flood or a repeat stops before it reaches the room.
    class Guard
    {
      public:
        explicit Guard(TimePoint now);

        // Returns the cleaned message, or why it will not be sent.
        std::expected<std::string, SAY_ERRORS> admit(const std::string& text, TimePoint now);

      private:
        double _tokens;
        TimePoint _filled_at;
        std::string _last;
    };

    // One per room. Counts everything said and mutes the room when the rate says
    // this is a flood rather than a conversation.
    class Breaker
    {
      public:
        [[nodiscard]] bool muted(TimePoint now) const;

        // Counts one message. True when this is the one that tripped it.
        bool record(TimePoint now);

      private:
        TimePoint _window_start{};
        int _count = 0;
        TimePoint _muted_until{};
    };
}  // namespace CHAT
