#include "llms/llms.hpp"

#include "database/queries.hpp"

#include <array>
#include <cstddef>
#include <sstream>
#include <string>
#include <string_view>

using json = nlohmann::json;

namespace
{
    constexpr std::string_view SITE_URL   = "https://larstokkie.com/";
    constexpr std::string_view GITHUB_URL = "https://github.com/LqrsLT";
    constexpr std::string_view CV_URL     = "https://larstokkie.com/cv.pdf";

    struct SkillGroup
    {
        std::string_view kind;
        std::string_view title;
    };

    constexpr std::array<SkillGroup, 3> SKILL_GROUPS{
        {{"language", "Languages"}, {"tool", "Tools"}, {"domain", "Domains"}}
    };

    std::string text(const json& object, const char* key)
    {
        const auto found = object.find(key);
        if (found == object.end() || !found->is_string())
        {
            return {};
        }
        return found->get<std::string>();
    }

    // the same shape the page shows: 2026, 2024- or 2023-2027
    std::string year_range(const json& object)
    {
        const json& start = object.value("startYear", json(nullptr));
        const json& end   = object.value("endYear", json(nullptr));
        if (!start.is_number_integer())
        {
            return end.is_number_integer() ? std::to_string(end.get<int>()) : std::string{};
        }
        const std::string from = std::to_string(start.get<int>());
        if (!end.is_number_integer())
        {
            return from + "-";
        }
        return start == end ? from : from + "-" + std::to_string(end.get<int>());
    }

    void write_heading(std::ostringstream& out, const std::string& title, const json& object)
    {
        const std::string years = year_range(object);
        out << "### " << title;
        if (!years.empty())
        {
            out << " (" << years << ")";
        }
        out << "\n\n";
    }

    void write_projects(std::ostringstream& out, const json& projects)
    {
        out << "## Projects\n\n";
        for (const auto& project : projects)
        {
            if (text(project, "kind") == "work")
            {
                continue;
            }
            write_heading(out, text(project, "title"), project);
            out << text(project, "longDescription") << "\n\n";

            const json& skills = project.value("skills", json::array());
            if (!skills.empty())
            {
                out << "Built with: ";
                for (std::size_t i = 0; i < skills.size(); ++i)
                {
                    out << (i == 0 ? "" : ", ") << text(skills[i], "name");
                }
                out << "\n\n";
            }

            out << "- [On the site](" << SITE_URL << "#" << text(project, "slug") << ")\n";
            for (const auto& link : project.value("links", json::array()))
            {
                out << "- [" << text(link, "label") << "](" << text(link, "url") << ")\n";
            }
            out << "\n";
        }
    }

    void write_experience(std::ostringstream& out, const json& cv)
    {
        out << "## Experience\n\n";
        for (const auto& job : cv.value("experience", json::array()))
        {
            const std::string company = text(job, "company");
            const std::string title   = text(job, "title");
            write_heading(out, company.empty() ? title : title + ", " + company, job);
            out << text(job, "description") << "\n\n";
            for (const auto& bullet : job.value("bullets", json::array()))
            {
                if (bullet.is_string())
                {
                    out << "- " << bullet.get<std::string>() << "\n";
                }
            }
            out << "\n";
        }

        out << "## Education\n\n";
        for (const auto& school : cv.value("education", json::array()))
        {
            out << "- " << year_range(school) << ": " << text(school, "degree") << ", "
                << text(school, "school") << "\n";
        }
        out << "\n";
    }

    // a language or tool no project uses is left out, as on the page
    void write_skills(std::ostringstream& out, const json& skills)
    {
        out << "## Skills\n\n";
        for (const auto& group : SKILL_GROUPS)
        {
            std::string names;
            for (const auto& skill : skills)
            {
                const bool in_group = text(skill, "kind") == group.kind;
                const bool used     = skill.value("projectCount", 0) > 0;
                if (in_group && (used || group.kind == "domain"))
                {
                    names += (names.empty() ? "" : ", ") + text(skill, "name");
                }
            }
            if (!names.empty())
            {
                out << "- " << group.title << ": " << names << "\n";
            }
        }
        out << "\n";
    }
}  // namespace

namespace LLMS
{
    std::string to_markdown(const json& about,
                            const json& projects,
                            const json& skills,
                            const json& cv)
    {
        std::ostringstream out;
        out << "# Lars Tokkie\n\n";
        // the intro has paragraphs now, and a blockquote would only take the first
        out << "> Software developer. Go and integrations at work, C++ at home.\n\n";
        out << text(about, "intro") << "\n\n";
        out << "This is the text of " << SITE_URL
            << ", a portfolio built as a tiling window manager. The page itself needs "
               "javascript.\n\n";

        const std::string profile = text(cv, "profile");
        if (!profile.empty())
        {
            out << profile << "\n\n";
        }

        write_projects(out, projects);
        write_experience(out, cv);
        write_skills(out, skills);

        out << "## Contact\n\n";
        out << "- Email: " << text(about, "email") << "\n";
        out << "- [GitHub](" << GITHUB_URL << ")\n";
        out << "- [CV as PDF](" << CV_URL << ")\n";
        return out.str();
    }

    std::expected<std::string, DB_ERRORS> render()
    {
        auto about = QUERIES::about();
        if (!about)
        {
            return std::unexpected(about.error());
        }
        auto projects = QUERIES::projects();
        if (!projects)
        {
            return std::unexpected(projects.error());
        }
        auto skills = QUERIES::skills();
        if (!skills)
        {
            return std::unexpected(skills.error());
        }
        auto cv = QUERIES::cv();
        if (!cv)
        {
            return std::unexpected(cv.error());
        }
        return to_markdown(*about, *projects, *skills, *cv);
    }
}  // namespace LLMS
