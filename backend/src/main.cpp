#include "crow.h"
#include "database/queries.cpp"

int main() {
  crow::SimpleApp app;

  CROW_ROUTE(app, "/")([]() { return "Portfolio API is running"; });

  CROW_ROUTE(app, "/api/about")([]() { return aboutData(); });

  CROW_ROUTE(app, "/api/projects")([]() { return boxes(); });

  CROW_ROUTE(app, "/api/resume")([]() { return resume(); });

  app.port(5000).multithreaded().run();
}