#include "chat/handle.hpp"

#include <algorithm>
#include <catch2/catch_test_macros.hpp>
#include <set>
#include <string>

TEST_CASE("a handle is a colour and an animal")
{
    const std::string handle = CHAT::make_handle();

    REQUIRE_FALSE(handle.empty());
    REQUIRE(handle.find('-') != std::string::npos);
}

TEST_CASE("a handle is safe to print in a terminal")
{
    // it gets rendered straight into an ssh session, so the same rule as messages
    for (int i = 0; i < 200; ++i)
    {
        const std::string handle = CHAT::make_handle();
        REQUIRE(std::ranges::all_of(handle,
                                    [](char letter)
                                    {
                                        const auto byte = static_cast<unsigned char>(letter);
                                        return byte >= 0x20 && byte <= 0x7e;
                                    }));
    }
}

TEST_CASE("handles are not all the same")
{
    std::set<std::string> seen;
    for (int i = 0; i < 100; ++i)
    {
        seen.insert(CHAT::make_handle());
    }

    REQUIRE(seen.size() > 1);
}
