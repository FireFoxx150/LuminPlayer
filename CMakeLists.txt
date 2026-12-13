cmake_minimum_required(VERSION 3.16)
project(lumin-native VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_AUTOMOC ON)

find_package(Qt6 REQUIRED COMPONENTS Widgets Test)
find_package(PkgConfig REQUIRED)
pkg_check_modules(MPV REQUIRED IMPORTED_TARGET mpv)

set(CORE_SOURCES src/player.cpp src/player.h src/resume.cpp src/resume.h src/icons.cpp src/icons.h src/theme.h)

add_executable(lumin-player src/main.cpp src/mainwindow.cpp src/mainwindow.h ${CORE_SOURCES})
target_link_libraries(lumin-player PRIVATE Qt6::Widgets PkgConfig::MPV)

enable_testing()
add_executable(test_resume tests/test_resume.cpp src/resume.cpp src/resume.h)
target_include_directories(test_resume PRIVATE src)
target_link_libraries(test_resume PRIVATE Qt6::Test)
add_test(NAME test_resume COMMAND test_resume)

add_executable(test_mainwindow tests/test_mainwindow.cpp src/mainwindow.cpp src/mainwindow.h src/player.cpp src/player.h src/resume.cpp src/resume.h src/icons.cpp src/icons.h src/theme.h)
target_include_directories(test_mainwindow PRIVATE src)
target_link_libraries(test_mainwindow PRIVATE Qt6::Widgets Qt6::Test PkgConfig::MPV)
add_test(NAME test_mainwindow COMMAND test_mainwindow)
set_tests_properties(test_mainwindow PROPERTIES ENVIRONMENT "LUMIN_TEST_CLIP=${CMAKE_CURRENT_SOURCE_DIR}/tests/data-clip.mp4")
