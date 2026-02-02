cmake_minimum_required(VERSION 3.15)
project(MyBackendApp VERSION 1.0 LANGUAGES CXX)

# Set C++ standard
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Crow CONFIG REQUIRED)
find_package(nlohmann_json CONFIG REQUIRED)
find_package(unofficial-sqlite3 CONFIG REQUIRED)
find_package(libpqxx CONFIG REQUIRED)

add_executable(backend_app main.cpp)

target_link_libraries(backend_app PRIVATE 
    Crow::Crow 
    nlohmann_json::nlohmann_json 
    unofficial::sqlite3::sqlite3 
    libpqxx::pqxx
)