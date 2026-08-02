#include "chat/handle.hpp"

#include <array>
#include <random>

namespace
{
    // The site's palette leans cyan, so the colours here stay in that family
    // rather than pulling in every hue.
    constexpr std::array COLOURS = {"cyan",
                                    "teal",
                                    "amber",
                                    "slate",
                                    "coral",
                                    "olive",
                                    "plum",
                                    "rust",
                                    "mint",
                                    "ash",
                                    "ochre",
                                    "azure",
                                    "sage",
                                    "clay",
                                    "ink"};

    constexpr std::array ANIMALS = {"otter",
                                    "heron",
                                    "lynx",
                                    "marten",
                                    "shrike",
                                    "vole",
                                    "raven",
                                    "pike",
                                    "adder",
                                    "hare",
                                    "tern",
                                    "stoat",
                                    "finch",
                                    "moth",
                                    "wren"};

    // seeded once per thread, because Crow answers on many
    std::mt19937& generator()
    {
        static thread_local std::mt19937 gen{std::random_device{}()};
        return gen;
    }

    const char* pick(const auto& words)
    {
        std::uniform_int_distribution<std::size_t> spread(0, words.size() - 1);
        return words[spread(generator())];
    }
}  // namespace

namespace CHAT
{
    std::string make_handle()
    {
        return std::string(pick(COLOURS)) + "-" + pick(ANIMALS);
    }
}  // namespace CHAT
