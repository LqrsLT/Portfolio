#include <map>
#include <nlohmann/json.hpp>
#include <string>
#include <variant>
#include "crow.h"
#include "../../database/projects.cc"

using json = nlohmann::json;

crow::response index() {
    std::map<std::string, int> m{{"CPU", 10}, {"GPU", 15}, {"RAM", 20}};

    return crow::response(json(m).dump());
}

crow::response aboutData(){
    json m;
    m["intro"] = "Student Technische Informatica met een passie voor low-level programmeren. Momenteel bezig met een stage bij Digitect waar ik werk aan Java-tools voor data verwerking. In mijn vrije tijd bouw ik graag aan projecten met Rust, C++ en hardware integratie.";
    m["skills"] = {"C++", "Rust", "GO", "Python", "Java", "HTML & CSS", "JavaScript", "React", "SQL", "NoSQL", "Bash/Shell"};
    m["email"] = "Contact@LarsTokkie.com";
    return crow::response(m.dump());
}

crow::response boxes(){
    return Boxes();
}

