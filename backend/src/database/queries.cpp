#include "database/queries.hpp"

#include <pqxx/pqxx>

#include <functional>
#include <mutex>
#include <string>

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

                const auto about_row = rows[0];
                json payload;
                payload["intro"] = about_row["intro"].as<std::string>();
                payload["email"] = about_row["email"].as<std::string>();
                payload["skills"] =
                    string_column(txn.exec("SELECT name FROM skills ORDER BY sort_order"));
                return payload;
            });
    }

    std::expected<json, DB_ERRORS> projects()
    {
        return in_transaction(
            [](pqxx::work& txn) -> std::expected<json, DB_ERRORS>
            {
                const pqxx::result rows =
                    txn.exec("SELECT id, start_year, end_year, title, explain_text, "
                             "short_description, long_description, image_path, alt_image "
                             "FROM projects ORDER BY sort_order");

                json payload = json::array();
                for (const auto& row : rows)
                {
                    const int project_id = row["id"].as<int>();

                    const json languages = string_column(
                        txn.exec("SELECT name FROM project_languages WHERE project_id = $1",
                                 pqxx::params{project_id}));

                    json links  = json::array();
                    json github = json::array();
                    const pqxx::result link_rows =
                        txn.exec("SELECT label, url, link_type FROM project_links "
                                 "WHERE project_id = $1",
                                 pqxx::params{project_id});
                    for (const auto& link : link_rows)
                    {
                        json entry = {
                            {"link",   link["label"].as<std::string>()},
                            {"adress", link["url"].as<std::string>()  }
                        };
                        if (link["link_type"].as<std::string>() == "github")
                        {
                            github.push_back(entry);
                        }
                        else
                        {
                            links.push_back(entry);
                        }
                    }

                    payload.push_back({
                        {"item",              project_id                                },
                        {"start",             row["start_year"].as<int>()               },
                        {"end",               row["end_year"].as<int>()                 },
                        {"title",             row["title"].as<std::string>()            },
                        {"explain",           row["explain_text"].as<std::string>()     },
                        {"languages",         languages                                 },
                        {"short_description", row["short_description"].as<std::string>()},
                        {"long_description",  row["long_description"].as<std::string>() },
                        {"image_path",        row["image_path"].as<std::string>()       },
                        {"alt_image",         row["alt_image"].as<std::string>()        },
                        {"links",             links                                     },
                        {"github",            github                                    }
                    });
                }
                return payload;
            });
    }

    std::expected<json, DB_ERRORS> resume()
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
                     string_column(txn.exec("SELECT language FROM resume_languages "
                                            "WHERE contact_id = $1", pqxx::params{contact["id"].as<int>()}))}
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
                        {"degree", row["degree"].as<std::string>()    },
                        {"school", row["school"].as<std::string>()    },
                        {"start",  row["start_year"].as<std::string>()},
                        {"end",    row["end_year"].as<std::string>()  }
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
