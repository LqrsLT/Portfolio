#include "crow.h"

#include "pages/index/index.cpp"
#include "pages/projects/projects.cpp"
#include "pages/resume/resume.cpp"

int main() {
    crow::SimpleApp app;

    CROW_ROUTE(app, "/")([]() { return "test"; });
    CROW_ROUTE(app, "/index")([]() { return index(); });
    CROW_ROUTE(app, "/index/about")([]() { return aboutData(); });
    CROW_ROUTE(app, "/index/projects")([]() { return boxes(); });
    CROW_ROUTE(app, "/projects")([]() { return projects(); });
    CROW_ROUTE(app, "/resume")([]() { return resume(); });

    app.port(3000).multithreaded().run();
}