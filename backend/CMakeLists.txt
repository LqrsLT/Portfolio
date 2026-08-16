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
find_package(Catch2 3 CONFIG REQUIRED)

set(
    CPP_TEMPLATE_SOURCES
    src/main.cpp
    src/database/database.cpp
    src/database/queries.cpp
    src/host/host.cpp
    src/http/proxy.cpp
    src/admin/auth.cpp
    src/admin/content.cpp
    src/chat/guard.cpp
    src/chat/handle.cpp
    src/chat/room.cpp
)

# The chat rules are pure logic with an injected clock, so they test without a
# socket, a server or a sleep.
set(
    CPP_TEMPLATE_TEST_SOURCES
    tests/guard_test.cpp
    tests/handle_test.cpp
)

add_executable(main ${CPP_TEMPLATE_SOURCES})
target_link_libraries(main PRIVATE
    Crow::Crow
    libpqxx::pqxx
    nlohmann_json::nlohmann_json
)
target_include_directories(main PRIVATE ${CMAKE_SOURCE_DIR}/src)
set_property(TARGET main PROPERTY CXX_STANDARD 23)

add_executable(tests ${CPP_TEMPLATE_TEST_SOURCES} src/chat/guard.cpp src/chat/handle.cpp)
target_link_libraries(tests PRIVATE Catch2::Catch2WithMain)
target_include_directories(tests PRIVATE ${CMAKE_SOURCE_DIR}/src)
set_property(TARGET tests PROPERTY CXX_STANDARD 23)

enable_testing()
add_test(NAME chat COMMAND tests)

add_custom_target(
    check-format
    COMMAND clang-format --dry-run ${CPP_TEMPLATE_SOURCES} ${CPP_TEMPLATE_TEST_SOURCES}
    WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
    COMMENT "checking format in src..."
)
