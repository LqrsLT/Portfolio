cmake_minimum_required(VERSION 3.15)
project(MyProject VERSION 1.0 LANGUAGES CXX)

# Set C++ standard
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find packages (vcpkg makes these available)
find_package(fmt CONFIG REQUIRED)

# Add your executable
add_executable(my_app main.cpp)

# Link the libraries
target_link_libraries(my_app PRIVATE fmt::fmt)