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
            {"title", i +"Digitect"},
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
