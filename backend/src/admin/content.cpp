#include "admin/content.hpp"

#include "database/database.hpp"

#include <pqxx/pqxx>

#include <algorithm>
#include <array>
#include <cctype>
#include <mutex>
#include <optional>
#include <string>
#include <utility>
#include <vector>

using json = nlohmann::json;

namespace
{
    // Anything arriving over http is untrusted, so every field has a ceiling and
    // nothing is written before all of them pass.
    constexpr std::size_t MAX_SLUG    = 64;
    constexpr std::size_t MAX_TITLE   = 255;
    constexpr std::size_t MAX_COMPANY = 255;
    constexpr std::size_t MAX_SHORT   = 500;
    constexpr std::size_t MAX_LONG    = 4000;
    constexpr std::size_t MAX_LABEL   = 255;
    constexpr std::size_t MAX_URL     = 512;
    constexpr std::size_t MAX_TAGS    = 30;
    constexpr std::size_t MAX_LINKS   = 10;
    constexpr std::size_t MAX_BULLETS = 20;
    constexpr std::size_t MAX_BULLET  = 500;

    constexpr int MIN_YEAR = 1970;
    constexpr int MAX_YEAR = 2200;

    bool is_slug(const std::string& value)
    {
        if (value.empty() || value.size() > MAX_SLUG)
        {
            return false;
        }
        if (!std::islower(static_cast<unsigned char>(value.front()))
            && !std::isdigit(static_cast<unsigned char>(value.front())))
        {
            return false;
        }
        return std::all_of(value.begin(),
                           value.end(),
                           [](unsigned char c)
                           { return std::islower(c) != 0 || std::isdigit(c) != 0 || c == '-'; });
    }

    // A missing key and a key of the wrong type are the same answer: no.
    std::optional<std::string> text(const json& body, const char* key, std::size_t max)
    {
        if (!body.contains(key) || !body[key].is_string())
        {
            return std::nullopt;
        }
        std::string value = body[key].get<std::string>();
        return value.size() <= max ? std::optional{std::move(value)} : std::nullopt;
    }

    // A list the caller either sent or left out. Leaving it out means that table is
    // not part of this edit; sending it replaces the table, an empty array included.
    template <typename T>
    struct ListEdit
    {
        bool sent = false;
        std::vector<T> values;
    };

    // Reads one of the short enum words. Absent leaves the fallback, present but not
    // a string is a refusal rather than a throw out of the json library.
    std::optional<std::string> word(const json& body, const char* key, const char* fallback)
    {
        if (!body.contains(key))
        {
            return std::string(fallback);
        }
        return text(body, key, MAX_SLUG);
    }

    // null is a real value here: an ongoing project has no end year.
    bool year_ok(const json& value)
    {
        if (value.is_null())
        {
            return true;
        }
        return value.is_number_integer() && value.get<int>() >= MIN_YEAR
               && value.get<int>() <= MAX_YEAR;
    }

    template <typename Fn>
    auto in_transaction(Fn&& build) -> decltype(build(std::declval<pqxx::work&>()))
    {
        using Result = decltype(build(std::declval<pqxx::work&>()));

        Database& db = Database::instance();
        std::lock_guard<std::mutex> lock(db.mutex());

        auto conn = db.connection();
        if (!conn)
        {
            return std::unexpected(ADMIN::CONTENT_ERRORS::QUERY_FAILED);
        }

        try
        {
            pqxx::work txn(conn->get());
            Result result = std::forward<Fn>(build)(txn);
            if (result)
            {
                txn.commit();
            }
            return result;
        }
        catch (const std::exception&)
        {
            return std::unexpected(ADMIN::CONTENT_ERRORS::QUERY_FAILED);
        }
    }
}  // namespace

namespace ADMIN
{

    std::expected<json, CONTENT_ERRORS> save_project(const json& body)
    {
        if (!body.is_object())
        {
            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
        }

        const auto slug   = text(body, "slug", MAX_SLUG);
        const auto title  = text(body, "title", MAX_TITLE);
        const auto shorts = text(body, "shortDescription", MAX_SHORT);
        const auto longs  = text(body, "longDescription", MAX_LONG);
        if (!slug || !is_slug(*slug) || !title || title->empty() || !shorts || !longs)
        {
            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
        }

        const auto kind = word(body, "kind", "project");
        if (!kind || (*kind != "project" && *kind != "work"))
        {
            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
        }

        const json start = body.contains("startYear") ? body["startYear"] : json(nullptr);
        const json end   = body.contains("endYear") ? body["endYear"] : json(nullptr);
        if (!year_ok(start) || !year_ok(end))
        {
            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
        }

        std::optional<std::string> company;
        if (body.contains("company") && !body["company"].is_null())
        {
            company = text(body, "company", MAX_COMPANY);
            if (!company)
            {
                return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
            }
        }

        // tags are skill slugs, so a tag that is not a skill is rejected here rather
        // than silently dropped by the join
        ListEdit<std::string> tags;
        if (body.contains("skills"))
        {
            if (!body["skills"].is_array() || body["skills"].size() > MAX_TAGS)
            {
                return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
            }
            tags.sent = true;
            for (const auto& tag : body["skills"])
            {
                if (!tag.is_string() || !is_slug(tag.get<std::string>()))
                {
                    return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                }
                tags.values.push_back(tag.get<std::string>());
            }
        }

        ListEdit<std::array<std::string, 3>> links;
        if (body.contains("links"))
        {
            if (!body["links"].is_array() || body["links"].size() > MAX_LINKS)
            {
                return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
            }
            links.sent = true;
            for (const auto& link : body["links"])
            {
                // an element that is not an object is bad input, not a crash
                if (!link.is_object())
                {
                    return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                }

                const auto label = text(link, "label", MAX_LABEL);
                const auto url   = text(link, "url", MAX_URL);
                const auto type  = word(link, "type", "link");
                if (!label || !url || !type || (*type != "link" && *type != "github"))
                {
                    return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                }
                // only http, so nothing can smuggle a javascript: url into the page
                if (!url->starts_with("https://") && !url->starts_with("http://"))
                {
                    return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                }
                links.values.push_back({*type, *label, *url});
            }
        }

        ListEdit<std::string> bullets;
        if (body.contains("bullets"))
        {
            if (!body["bullets"].is_array() || body["bullets"].size() > MAX_BULLETS)
            {
                return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
            }
            bullets.sent = true;
            for (const auto& bullet : body["bullets"])
            {
                if (!bullet.is_string() || bullet.get<std::string>().size() > MAX_BULLET)
                {
                    return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                }
                bullets.values.push_back(bullet.get<std::string>());
            }
        }

        return in_transaction(
            [&](pqxx::work& txn) -> std::expected<json, CONTENT_ERRORS>
            {
                const pqxx::result saved = txn.exec(
                    "INSERT INTO projects (slug, kind, company, start_year, end_year, title, "
                    "short_description, long_description) "
                    "VALUES ($1, $2, $3, $4, $5, $6, $7, $8) "
                    "ON CONFLICT (slug) DO UPDATE SET kind = EXCLUDED.kind, "
                    "company = EXCLUDED.company, start_year = EXCLUDED.start_year, "
                    "end_year = EXCLUDED.end_year, title = EXCLUDED.title, "
                    "short_description = EXCLUDED.short_description, "
                    "long_description = EXCLUDED.long_description "
                    "RETURNING id",
                    pqxx::params{
                        *slug,
                        *kind,
                        company,
                        start.is_null() ? std::optional<int>{} : std::optional{start.get<int>()},
                        end.is_null() ? std::optional<int>{} : std::optional{end.get<int>()},
                        *title,
                        *shorts,
                        *longs});

                const int id = saved[0][0].as<int>();

                // A list is only touched when the caller sent it. The form posts no
                // links and no bullets, and an edit must not wipe what it never saw.
                if (tags.sent)
                {
                    txn.exec("DELETE FROM project_skills WHERE project_id = $1", pqxx::params{id});
                    for (const auto& tag : tags.values)
                    {
                        const pqxx::result joined =
                            txn.exec("INSERT INTO project_skills (project_id, skill_id) "
                                     "SELECT $1, id FROM skills WHERE slug = $2 "
                                     "ON CONFLICT DO NOTHING RETURNING skill_id",
                                     pqxx::params{id, tag});
                        if (joined.empty())
                        {
                            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
                        }
                    }
                }

                if (links.sent)
                {
                    txn.exec("DELETE FROM project_links WHERE project_id = $1", pqxx::params{id});
                    for (const auto& link : links.values)
                    {
                        txn.exec("INSERT INTO project_links (project_id, link_type, label, url) "
                                 "VALUES ($1, $2, $3, $4)",
                                 pqxx::params{id, link[0], link[1], link[2]});
                    }
                }

                if (bullets.sent)
                {
                    txn.exec("DELETE FROM project_bullets WHERE project_id = $1", pqxx::params{id});
                    for (std::size_t at = 0; at < bullets.values.size(); at += 1)
                    {
                        txn.exec("INSERT INTO project_bullets (project_id, bullet, sort_order) "
                                 "VALUES ($1, $2, $3)",
                                 pqxx::params{id, bullets.values[at], static_cast<int>(at)});
                    }
                }

                return json{
                    {"slug", *slug}
                };
            });
    }

    std::expected<json, CONTENT_ERRORS> delete_project(const std::string& slug)
    {
        if (!is_slug(slug))
        {
            return std::unexpected(CONTENT_ERRORS::INVALID_INPUT);
        }

        return in_transaction(
            [&](pqxx::work& txn) -> std::expected<json, CONTENT_ERRORS>
            {
                const pqxx::result gone = txn.exec(
                    "DELETE FROM projects WHERE slug = $1 RETURNING slug", pqxx::params{slug});
                if (gone.empty())
                {
                    return std::unexpected(CONTENT_ERRORS::NOT_FOUND);
                }
                return json{
                    {"slug", slug}
                };
            });
    }

}  // namespace ADMIN
