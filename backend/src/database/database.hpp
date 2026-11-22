#pragma once

#include <pqxx/pqxx>

#include <expected>
#include <functional>
#include <memory>
#include <mutex>
#include <string>

enum class DB_ERRORS
{
    CONNECTION_FAILED,
    QUERY_FAILED,
    NO_ROWS
};

// One process-wide connection behind a mutex. Crow serves requests on many
// threads, a libpqxx connection cannot be shared, so callers lock first.
class Database
{
  public:
    static Database& instance();

    // opens on first use and retries on a later call if the server was not up yet
    std::expected<std::reference_wrapper<pqxx::connection>, DB_ERRORS> connection();
    std::mutex& mutex();

    // For work that must not hold the lock above and so opens a connection of its
    // own. The env parsing stays in one place.
    const std::string& connection_string() const;

    Database(const Database&)            = delete;
    Database& operator=(const Database&) = delete;

  private:
    Database();

    std::string _conn_string;
    std::unique_ptr<pqxx::connection> _conn;
    std::mutex _mtx;
};
