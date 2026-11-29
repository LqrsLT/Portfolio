#include "host/host.hpp"

#include <cstddef>
#include <fstream>
#include <optional>
#include <string>
#include <sys/utsname.h>

using json = nlohmann::json;

namespace
{
    constexpr const char* UPTIME_PATH  = "/proc/uptime";
    constexpr const char* LOADAVG_PATH = "/proc/loadavg";
    constexpr const char* THERMAL_PATH = "/sys/class/thermal/thermal_zone0/temp";
    constexpr const char* MODEL_PATH   = "/proc/device-tree/model";

    // the thermal zone reports millidegrees
    constexpr double MILLIDEGREES_PER_DEGREE = 1000.0;

    struct Load
    {
        double one;
        double five;
        double fifteen;
    };

    std::optional<double> read_uptime_seconds()
    {
        std::ifstream file(UPTIME_PATH);
        double seconds = 0.0;
        if (file >> seconds)
        {
            return seconds;
        }
        return std::nullopt;
    }

    std::optional<Load> read_load()
    {
        std::ifstream file(LOADAVG_PATH);
        Load load{};
        if (file >> load.one >> load.five >> load.fifteen)
        {
            return load;
        }
        return std::nullopt;
    }

    std::optional<double> read_cpu_celsius()
    {
        std::ifstream file(THERMAL_PATH);
        double millidegrees = 0.0;
        if (file >> millidegrees)
        {
            return millidegrees / MILLIDEGREES_PER_DEGREE;
        }
        return std::nullopt;
    }

    // only a device tree machine has this, so a laptop reports no model at all
    std::optional<std::string> read_model()
    {
        std::ifstream file(MODEL_PATH);
        std::string model;
        if (!std::getline(file, model))
        {
            return std::nullopt;
        }

        // the device tree terminates the string, json will not take the null byte
        while (!model.empty() && model.back() == '\0')
        {
            model.pop_back();
        }
        if (model.empty())
        {
            return std::nullopt;
        }
        return model;
    }

    std::string read_kernel()
    {
        utsname info{};
        if (uname(&info) != 0)
        {
            return "unknown";
        }
        // major.minor only. The full release names the exact build, which tells
        // anyone looking which known exploits are worth trying.
        const std::string release(static_cast<const char*>(info.release));
        const std::size_t major_end = release.find('.');
        if (major_end == std::string::npos)
        {
            return release;
        }
        const std::size_t minor_end = release.find_first_not_of("0123456789", major_end + 1);
        return release.substr(0, minor_end);
    }
}  // namespace

namespace HOST
{
    std::expected<json, HOST_ERRORS> stats()
    {
        const auto uptime = read_uptime_seconds();
        const auto load   = read_load();
        if (!uptime || !load)
        {
            return std::unexpected(HOST_ERRORS::UNREADABLE);
        }

        const auto model   = read_model();
        const auto celsius = read_cpu_celsius();

        json out;
        out["uptimeSeconds"] = *uptime;
        out["load"]          = json::array({load->one, load->five, load->fifteen});
        out["kernel"]        = read_kernel();
        out["model"]         = model ? json(*model) : json(nullptr);
        out["cpuCelsius"]    = celsius ? json(*celsius) : json(nullptr);
        return out;
    }
}  // namespace HOST
