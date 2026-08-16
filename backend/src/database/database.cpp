#include "database/database.hpp"

#include <cstdlib>

namespace
{
    std::string env_or(const char* name, const char* fallback)
    {
        const char* value = std::getenv(name);
        return value ? std::string(value) : std::string(fallback);
    }
}  // namespace

Database& Database::instance()
{
    static Database db;
    return db;
}

Database::Database()
{
    _conn_string = "host=" + env_or("DB_HOST", "localhost") + " port=" + env_or("DB_PORT", "5432")
                   + " dbname=" + env_or("DB_NAME", "portfolio") + " user="
                   + env_or("DB_USER", "portfolio") + " password=" + env_or("DB_PASS", "portfolio");
}

std::expected<std::reference_wrapper<pqxx::connection>, DB_ERRORS> Database::connection()
{
    if (_conn && _conn->is_open())
    {
        return std::ref(*_conn);
    }

    try
    {
        _conn = std::make_unique<pqxx::connection>(_conn_string);
        return std::ref(*_conn);
    }
    catch (const std::exception&)
    {
        _conn.reset();
        return std::unexpected(DB_ERRORS::CONNECTION_FAILED);
    }
}

std::mutex& Database::mutex()
{
    return _mtx;
}

const std::string& Database::connection_string() const
{
    return _conn_string;
}
