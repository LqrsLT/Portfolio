# CMakeLists.txt
cmake_minimum_required(VERSION 3.15)
project(website)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

if(NOT APPLE)
    # set(CMAKE_CXX_CLANG_TIDY clang-tidy)
endif()

find_package(Crow CONFIG REQUIRED)
find_package(libpqxx CONFIG REQUIRED)
find_package(nlohmann_json CONFIG REQUIRED)

set(
    CPP_TEMPLATE_SOURCES
    src/main.cpp
    src/database/database.cpp
    src/database/queries.cpp
    src/host/host.cpp
    src/http/proxy.cpp
    src/admin/auth.cpp
    src/admin/content.cpp
    src/admin/totp.cpp
    src/llms/llms.cpp
)

add_executable(main ${CPP_TEMPLATE_SOURCES})
target_link_libraries(main PRIVATE
    Crow::Crow
    libpqxx::pqxx
    nlohmann_json::nlohmann_json
)
target_include_directories(main PRIVATE ${CMAKE_SOURCE_DIR}/src)
set_property(TARGET main PROPERTY CXX_STANDARD 23)

add_custom_target(
    check-format
    COMMAND clang-format --dry-run ${CPP_TEMPLATE_SOURCES}
    WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
    COMMENT "checking format in src..."
)
