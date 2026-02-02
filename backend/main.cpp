#include "crow.h"

#include "index/index.cpp"
#include "projects/projects.cpp"
#include "resume/resume.cpp"

int main() {
    crow::SimpleApp app;

    CROW_ROUTE(app, "/")([]() { return "test"; });
    CROW_ROUTE(app, "/index")([]() { return index(); });
    CROW_ROUTE(app, "/projects")([]() { return projects(); });
    CROW_ROUTE(app, "/resume")([]() { return resume(); });

    app.port(3000).multithreaded().run();
}