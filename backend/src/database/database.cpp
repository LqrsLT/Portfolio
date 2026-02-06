#include <cstdlib>
#include <memory>
#include <mutex>
#include <pqxx/pqxx>
#include <string>

class Database {
 public:
  static Database& instance() {
    static Database db;
    return db;
  }

  pqxx::connection& connection() { return *conn_; }
  std::mutex& mutex() { return mtx_; }

  Database(const Database&) = delete;
  Database& operator=(const Database&) = delete;

 private:
  Database() {
    const char* host = std::getenv("DB_HOST");
    const char* port = std::getenv("DB_PORT");
    const char* name = std::getenv("DB_NAME");
    const char* user = std::getenv("DB_USER");
    const char* pass = std::getenv("DB_PASS");

    std::string connStr = "host=" + std::string(host ? host : "localhost") +
                          " port=" + std::string(port ? port : "5432") +
                          " dbname=" + std::string(name ? name : "portfolio") +
                          " user=" + std::string(user ? user : "portfolio") +
                          " password=" + std::string(pass ? pass : "portfolio");

    conn_ = std::make_unique<pqxx::connection>(connStr);
  }

  std::unique_ptr<pqxx::connection> conn_;
  std::mutex mtx_;
};