#include "chat/guard.hpp"

#include <algorithm>
#include <cstddef>

namespace
{
    constexpr std::size_t MAX_TEXT_LENGTH = 200;

    // A short burst reads as a conversation, a sustained stream does not.
    constexpr double BUCKET_CAPACITY = 5.0;
    constexpr double REFILL_SECONDS  = 2.0;

    constexpr int BREAKER_LIMIT   = 30;
    constexpr auto BREAKER_WINDOW = std::chrono::seconds(10);
    constexpr auto MUTE_DURATION  = std::chrono::minutes(10);

    constexpr unsigned char ASCII_FIRST = 0x20;
    constexpr unsigned char ASCII_LAST  = 0x7e;

    std::string trim(const std::string& text)
    {
        const auto first = text.find_first_not_of(' ');
        if (first == std::string::npos)
        {
            return {};
        }
        return text.substr(first, text.find_last_not_of(' ') - first + 1);
    }

    // Anything outside this range is refused rather than stripped. A raw escape
    // would clear the screen of every ssh session in the room.
    bool printable_ascii(const std::string& text)
    {
        return std::ranges::all_of(text,
                                   [](char letter)
                                   {
                                       const auto byte = static_cast<unsigned char>(letter);
                                       return byte >= ASCII_FIRST && byte <= ASCII_LAST;
                                   });
    }
}  // namespace

namespace CHAT
{
    const char* refusal(SAY_ERRORS error)
    {
        switch (error)
        {
        case SAY_ERRORS::EMPTY:
            return "say something first.";
        case SAY_ERRORS::TOO_LONG:
            return "that is too long for one message.";
        case SAY_ERRORS::NOT_ASCII:
            return "plain ascii only in here.";
        case SAY_ERRORS::REPEATED:
            return "you just said that.";
        case SAY_ERRORS::ROOM_MUTED:
            return "the room is quiet for a moment.";
        case SAY_ERRORS::TOO_FAST:
        default:
            return "too fast, wait a moment.";
        }
    }

    Guard::Guard(TimePoint now)
        : _tokens(BUCKET_CAPACITY),
          _filled_at(now)
    {
    }

    std::expected<std::string, SAY_ERRORS> Guard::admit(const std::string& text, TimePoint now)
    {
        // The token is spent before anything else is checked, so a sender being
        // refused over and over still runs out.
        const double elapsed = std::chrono::duration<double>(now - _filled_at).count();
        _tokens              = std::min(BUCKET_CAPACITY, _tokens + (elapsed / REFILL_SECONDS));
        _filled_at           = now;

        if (_tokens < 1.0)
        {
            return std::unexpected(SAY_ERRORS::TOO_FAST);
        }
        _tokens -= 1.0;

        const std::string cleaned = trim(text);
        if (cleaned.empty())
        {
            return std::unexpected(SAY_ERRORS::EMPTY);
        }
        if (cleaned.size() > MAX_TEXT_LENGTH)
        {
            return std::unexpected(SAY_ERRORS::TOO_LONG);
        }
        if (!printable_ascii(cleaned))
        {
            return std::unexpected(SAY_ERRORS::NOT_ASCII);
        }
        if (cleaned == _last)
        {
            return std::unexpected(SAY_ERRORS::REPEATED);
        }

        _last = cleaned;
        return cleaned;
    }

    bool Breaker::muted(TimePoint now) const
    {
        return now < _muted_until;
    }

    bool Breaker::record(TimePoint now)
    {
        if (now - _window_start > BREAKER_WINDOW)
        {
            _window_start = now;
            _count        = 0;
        }

        _count += 1;
        if (_count <= BREAKER_LIMIT)
        {
            return false;
        }

        _muted_until  = now + MUTE_DURATION;
        _window_start = now;
        _count        = 0;
        return true;
    }
}  // namespace CHAT
