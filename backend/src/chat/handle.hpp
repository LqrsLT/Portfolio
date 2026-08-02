#pragma once

#include <string>

// A throwaway name per connection. Not an identity, it just makes a conversation
// between strangers readable.
namespace CHAT
{
    // Colour and animal, like "cyan-otter". Never empty.
    std::string make_handle();
}  // namespace CHAT
