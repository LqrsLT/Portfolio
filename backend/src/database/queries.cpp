#include "database/queries.hpp"

#include <pqxx/pqxx>

#include <functional>
#include <mutex>
#include <string>
#include <utility>

using json = nlohmann::json;

namespace
{
    // Every query runs the same way: take the lock, get the connection, hand a
    // transaction to the caller. This is the only place pqxx exceptions are caught.
    template <typename Fn>
    std::expected<json, DB_ERRORS> in_transaction(Fn&& build)
    {
        Database& db = Database::instance();
        std::lock_guard<std::mutex> lock(db.mutex());

        auto conn = db.connection();
        if (!conn)
        {
            return std::unexpected(conn.error());
        }

        try
        {
            pqxx::work txn(conn->get());
            auto result = std::forward<Fn>(build)(txn);
            if (result)
            {
                txn.commit();
            }
            return result;
        }
        catch (const std::exception&)
        {
            return std::unexpected(DB_ERRORS::QUERY_FAILED);
        }
    }

    json string_column(const pqxx::result& rows)
    {
        json values = json::array();
        for (const auto& row : rows)
        {
            values.push_back(row[0].as<std::string>());
        }
        return values;
    }

    // start_year and end_year are nullable, an ongoing project has no end
    template <typename Field>
    json year_or_null(const Field& field)
    {
        return field.is_null() ? json(nullptr) : json(field.template as<int>());
    }
}  // namespace

namespace QUERIES
{

    std::expected<json, DB_ERRORS> about()
    {
        return in_transaction(
            [](pqxx::work& txn) -> std::expected<json, DB_ERRORS>
            {
                const pqxx::result rows = txn.exec("SELECT intro, email FROM about LIMIT 1");
                if (rows.empty())
                {
                    return std::unexpected(DB_ERRORS::NO_ROWS);
                }

                const auto row = rows[0];
                return json{
                    {"intro", row["intro"].as<std::string>()},
                    {"email", row["email"].as<std::string>()}
                };
            });
    }

    std::expected<json, DB_ERRORS> skills()
    {
        return in_transaction(
            [](pqxx::work& txn) -> std::expected<json, DB_ERRORS>
            {
                json payload = json::array();
                for (const auto& row : txn.exec("SELECT name FROM skills ORDER BY sort_order"))
                {
                    payload.push_back({
                        {"name", row["name"].as<std::string>()}
                    });
                }
                return payload;
            });
    }

    std::expected<json, DB_ERRORS> projects()
    {
        return in_transaction(
            [](pqxx::work& txn) -> std::expected<json, DB_ERRORS>
            {
                const pqxx::result rows =
                    txn.exec("SELECT id, slug, start_year, end_year, title, "
                             "short_description, long_description, image_path, alt_image "
                             "FROM projects ORDER BY sort_order");

                json payload = json::array();
                for (const auto& row : rows)
                {
                    const int project_id = row["id"].as<int>();

                    json links = json::array();
                    const pqxx::result link_rows =
                        txn.exec("SELECT label, url, link_type FROM project_links "
                                 "WHERE project_id = $1",
                                 pqxx::params{project_id});
                    for (const auto& link : link_rows)
                    {
                        links.push_back({
                            {"label", link["label"].as<std::string>()    },
                            {"url",   link["url"].as<std::string>()      },
                            {"type",  link["link_type"].as<std::string>()}
                        });
                    }

                    payload.push_back({
                        {"slug", row["slug"].as<std::string>()},
                        {"title", row["title"].as<std::string>()},
                        {"startYear", year_or_null(row["start_year"])},
                        {"endYear", year_or_null(row["end_year"])},
                        {"shortDescription", row["short_description"].as<std::string>()},
                        {"longDescription", row["long_description"].as<std::string>()},
                        {"imagePath", row["image_path"].as<std::string>()},
                        {"altImage", row["alt_image"].as<std::string>()},
                        {"languages",
                         string_column(
                             txn.exec("SELECT name FROM project_languages WHERE project_id = $1",
                         pqxx::params{project_id}))},
                        {"links", links}
                    });
                }
                return payload;
            });
    }

    std::expected<json, DB_ERRORS> cv()
    {
        return in_transaction(
            [](pqxx::work& txn) -> std::expected<json, DB_ERRORS>
            {
                const pqxx::result contact_rows =
                    txn.exec("SELECT id, email, location FROM resume_contact LIMIT 1");
                const pqxx::result profile_rows =
                    txn.exec("SELECT text FROM resume_profile LIMIT 1");
                if (contact_rows.empty() || profile_rows.empty())
                {
                    return std::unexpected(DB_ERRORS::NO_ROWS);
                }

                const auto contact = contact_rows[0];
                json payload;
                payload["contact"] = {
                    {"email", contact["email"].as<std::string>()},
                    {"location", contact["location"].as<std::string>()},
                    {"languages",
                     string_column(
                         txn.exec("SELECT language FROM resume_languages WHERE contact_id = $1",
                     pqxx::params{contact["id"].as<int>()}))}
                };
                payload["profile"] = profile_rows[0][0].as<std::string>();

                json experience = json::array();
                const pqxx::result experience_rows =
                    txn.exec("SELECT id, title, company, start_year, end_year, description "
                             "FROM resume_experience ORDER BY sort_order");
                for (const auto& row : experience_rows)
                {
                    experience.push_back({
                        {"title", row["title"].as<std::string>()},
                        {"company", row["company"].as<std::string>()},
                        {"startYear", row["start_year"].as<std::string>()},
                        {"endYear", row["end_year"].as<std::string>()},
                        {"description", row["description"].as<std::string>()},
                        {"bullets",
                         string_column(txn.exec("SELECT bullet FROM resume_experience_bullets "
                                                "WHERE experience_id = $1 ORDER BY sort_order", pqxx::params{row["id"].as<int>()}))}
                    });
                }
                payload["experience"] = experience;

                json education = json::array();
                const pqxx::result education_rows =
                    txn.exec("SELECT degree, school, start_year, end_year "
                             "FROM resume_education ORDER BY sort_order");
                for (const auto& row : education_rows)
                {
                    education.push_back({
                        {"degree",    row["degree"].as<std::string>()    },
                        {"school",    row["school"].as<std::string>()    },
                        {"startYear", row["start_year"].as<std::string>()},
                        {"endYear",   row["end_year"].as<std::string>()  }
                    });
                }
                payload["education"] = education;

                payload["expertise"] = string_column(
                    txn.exec("SELECT name FROM resume_expertise ORDER BY sort_order"));

                json references = json::array();
                for (const auto& row : txn.exec("SELECT name, title FROM resume_references"))
                {
                    references.push_back({
                        {"name",  row["name"].as<std::string>() },
                        {"title", row["title"].as<std::string>()}
                    });
                }
                payload["references"] = references;

                return payload;
            });
    }

}  // namespace QUERIES
