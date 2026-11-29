#pragma once

#include "database/database.hpp"

#include <pqxx/pqxx>

#include <exception>
#include <expected>
#include <mutex>
#include <utility>

namespace DATABASE
{
    // Lock, connect, run the build and commit if it succeeded.
    // This is the only place pqxx exceptions are caught.
    template <typename Fn, typename E>
    auto in_transaction(Fn&& build, E on_connection_failed, E on_query_failed)
        -> decltype(build(std::declval<pqxx::work&>()))
    {
        using Result = decltype(build(std::declval<pqxx::work&>()));

        Database& db = Database::instance();
        std::lock_guard<std::mutex> lock(db.mutex());

        auto conn = db.connection();
        if (!conn)
        {
            return std::unexpected(on_connection_failed);
        }

        try
        {
            pqxx::work txn(conn->get());
            Result result = std::forward<Fn>(build)(txn);
            if (result)
            {
                txn.commit();
            }
            return result;
        }
        catch (const std::exception&)
        {
            return std::unexpected(on_query_failed);
        }
    }
}  // namespace DATABASE
