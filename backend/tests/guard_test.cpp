#include "chat/guard.hpp"

#include <catch2/catch_test_macros.hpp>
#include <string>

using namespace CHAT;

namespace
{
    constexpr TimePoint START{};

    TimePoint at(int seconds)
    {
        return START + std::chrono::seconds(seconds);
    }
}  // namespace

TEST_CASE("a plain message is admitted and comes back trimmed")
{
    Guard guard(at(0));

    const auto said = guard.admit("  hello  ", at(0));

    REQUIRE(said.has_value());
    REQUIRE(*said == "hello");
}

TEST_CASE("nothing to say is refused")
{
    Guard guard(at(0));

    REQUIRE(guard.admit("", at(0)).error() == SAY_ERRORS::EMPTY);
    REQUIRE(guard.admit("     ", at(0)).error() == SAY_ERRORS::EMPTY);
}

TEST_CASE("a message longer than the cap is refused")
{
    Guard guard(at(0));

    REQUIRE(guard.admit(std::string(200, 'a'), at(0)).has_value());
    REQUIRE(guard.admit(std::string(201, 'b'), at(0)).error() == SAY_ERRORS::TOO_LONG);
}

TEST_CASE("an escape sequence never reaches the room")
{
    Guard guard(at(0));

    // this one clears the screen of every ssh session if it gets through
    REQUIRE(guard.admit("hi\x1b[2J", at(0)).error() == SAY_ERRORS::NOT_ASCII);
    REQUIRE(guard.admit("bell\x07", at(0)).error() == SAY_ERRORS::NOT_ASCII);
    REQUIRE(guard.admit("tab\there", at(0)).error() == SAY_ERRORS::NOT_ASCII);
}

TEST_CASE("anything outside printable ascii is refused")
{
    Guard guard(at(0));

    // utf-8 for cafe with an accent, and the right-to-left override
    REQUIRE(guard.admit("caf\xc3\xa9", at(0)).error() == SAY_ERRORS::NOT_ASCII);
    REQUIRE(guard.admit("\xe2\x80\xaeolleh", at(0)).error() == SAY_ERRORS::NOT_ASCII);
}

TEST_CASE("saying the same thing twice in a row is refused")
{
    Guard guard(at(0));

    REQUIRE(guard.admit("hi", at(0)).has_value());
    REQUIRE(guard.admit("hi", at(0)).error() == SAY_ERRORS::REPEATED);

    // something else in between clears it
    REQUIRE(guard.admit("ok", at(0)).has_value());
    REQUIRE(guard.admit("hi", at(0)).has_value());
}

TEST_CASE("a burst drains the bucket and time refills it")
{
    Guard guard(at(0));

    for (int i = 0; i < 5; ++i)
    {
        REQUIRE(guard.admit("m" + std::to_string(i), at(0)).has_value());
    }
    REQUIRE(guard.admit("one more", at(0)).error() == SAY_ERRORS::TOO_FAST);

    // one token every two seconds
    REQUIRE(guard.admit("still early", at(1)).error() == SAY_ERRORS::TOO_FAST);
    REQUIRE(guard.admit("now fine", at(2)).has_value());
}

TEST_CASE("a refused message still costs a token")
{
    Guard guard(at(0));

    // otherwise a sender could hammer the room for free with rejects
    for (int i = 0; i < 5; ++i)
    {
        REQUIRE(guard.admit("", at(0)).error() == SAY_ERRORS::EMPTY);
    }
    REQUIRE(guard.admit("hello", at(0)).error() == SAY_ERRORS::TOO_FAST);
}

TEST_CASE("the bucket never fills past its capacity")
{
    Guard guard(at(0));

    // idle for an hour, still only five in a burst
    for (int i = 0; i < 5; ++i)
    {
        REQUIRE(guard.admit("m" + std::to_string(i), at(3600)).has_value());
    }
    REQUIRE(guard.admit("six", at(3600)).error() == SAY_ERRORS::TOO_FAST);
}

TEST_CASE("the breaker leaves a normal conversation alone")
{
    Breaker breaker;

    for (int i = 0; i < 30; ++i)
    {
        REQUIRE_FALSE(breaker.record(at(0)));
    }
    REQUIRE_FALSE(breaker.muted(at(0)));
}

TEST_CASE("the breaker trips on a flood and heals itself")
{
    Breaker breaker;

    for (int i = 0; i < 30; ++i)
    {
        REQUIRE_FALSE(breaker.record(at(0)));
    }
    REQUIRE(breaker.record(at(0)));
    REQUIRE(breaker.muted(at(0)));

    // muted for ten minutes, then open again with no intervention
    REQUIRE(breaker.muted(at(599)));
    REQUIRE_FALSE(breaker.muted(at(601)));
}

TEST_CASE("the breaker counts per window, not forever")
{
    Breaker breaker;

    for (int i = 0; i < 30; ++i)
    {
        REQUIRE_FALSE(breaker.record(at(0)));
    }

    // a new window past ten seconds starts the count again
    REQUIRE_FALSE(breaker.record(at(11)));
    REQUIRE_FALSE(breaker.muted(at(11)));
}
