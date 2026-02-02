#include <map>
#include <nlohmann/json.hpp>
#include <string>
#include <variant>
#include "crow.h"

using json = nlohmann::json;

crow::response Boxes() {
    json boxesData = json::array();

    for (int i = 0; i < 10; i++) {
        boxesData.push_back({
            {"item", i},
            {"start", 2025},
            {"end", 2026},
            {"title", i +"Digitect"},
            {"explain", "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta aspernatur voluptatem ipsa debitis vitae consequatur exercitationem quam. Iure veniam dolorum distinctio consectetur."},
            {"languages", {"C++", "rust"}},
            {"short_description", "Working at digitect Working at digitect Working at digitect  Working at digitect  Working at digitect"},
            {"long_description", "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?"},
            {"image_path", ""},
            {"alt_image", "test"},
            {"links", json::array({
                {{"link", "test"}, {"adress", "https://test.com"}},
                {{"link", "test2"}, {"adress", "https://test2.com"}}
            })},
            {"github", json::array({
                {{"link", "test"}, {"adress", "https://test.com"}}
            })}
        });
    }


    return crow::response(boxesData.dump());
}
