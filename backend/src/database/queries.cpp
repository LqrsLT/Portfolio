#include <nlohmann/json.hpp>
#include <pqxx/pqxx>

#include "crow.h"
#include "database.cpp"

using json = nlohmann::json;

crow::response aboutData() {
  auto& db = Database::instance();
  std::lock_guard<std::mutex> lock(db.mutex());
  auto& conn = db.connection();
  pqxx::work txn(conn);

  // Fetch about info
  auto about_row = txn.exec1("SELECT intro, email FROM about LIMIT 1");

  json m;
  m["intro"] = about_row[0].as<std::string>();
  m["email"] = about_row[1].as<std::string>();

  // Fetch skills
  auto skills = txn.exec("SELECT name FROM skills ORDER BY sort_order");
  m["skills"] = json::array();
  for (auto const& row : skills) {
    m["skills"].push_back(row[0].as<std::string>());
  }

  txn.commit();
  crow::response res(m.dump());
  res.add_header("Content-Type", "application/json");
  return res;
}

crow::response boxes() {
  auto& db = Database::instance();
  std::lock_guard<std::mutex> lock(db.mutex());
  auto& conn = db.connection();
  pqxx::work txn(conn);

  auto projects = txn.exec(
      "SELECT id, start_year, end_year, title, explain_text, "
      "short_description, long_description, image_path, alt_image "
      "FROM projects ORDER BY sort_order");

  json result = json::array();
  for (auto const& row : projects) {
    int pid = row["id"].as<int>();

    // Languages
    auto langs =
        txn.exec("SELECT name FROM project_languages WHERE project_id = " +
                 txn.quote(pid));
    json langArr = json::array();
    for (auto const& l : langs) {
      langArr.push_back(l[0].as<std::string>());
    }

    // Links
    auto links =
        txn.exec("SELECT label, url FROM project_links WHERE project_id = " +
                 txn.quote(pid) + " AND link_type = 'link'");
    json linksArr = json::array();
    for (auto const& l : links) {
      linksArr.push_back({{"link", l[0].as<std::string>()},
                          {"adress", l[1].as<std::string>()}});
    }

    // Github links
    auto ghLinks =
        txn.exec("SELECT label, url FROM project_links WHERE project_id = " +
                 txn.quote(pid) + " AND link_type = 'github'");
    json ghArr = json::array();
    for (auto const& g : ghLinks) {
      ghArr.push_back({{"link", g[0].as<std::string>()},
                       {"adress", g[1].as<std::string>()}});
    }

    result.push_back(
        {{"item", pid},
         {"start", row["start_year"].as<int>()},
         {"end", row["end_year"].as<int>()},
         {"title", row["title"].as<std::string>()},
         {"explain", row["explain_text"].as<std::string>()},
         {"languages", langArr},
         {"short_description", row["short_description"].as<std::string>()},
         {"long_description", row["long_description"].as<std::string>()},
         {"image_path", row["image_path"].as<std::string>()},
         {"alt_image", row["alt_image"].as<std::string>()},
         {"links", linksArr},
         {"github", ghArr}});
  }

  txn.commit();
  crow::response res(result.dump());
  res.add_header("Content-Type", "application/json");
  return res;
}

crow::response resume() {
  auto& db = Database::instance();
  std::lock_guard<std::mutex> lock(db.mutex());
  auto& conn = db.connection();
  pqxx::work txn(conn);

  json resumeData;

  // Contact
  auto contact =
      txn.exec1("SELECT email, location FROM resume_contact LIMIT 1");
  auto contactId =
      txn.exec1("SELECT id FROM resume_contact LIMIT 1")[0].as<int>();
  auto langs =
      txn.exec("SELECT language FROM resume_languages WHERE contact_id = " +
               txn.quote(contactId));
  json langArr = json::array();
  for (auto const& l : langs) {
    langArr.push_back(l[0].as<std::string>());
  }
  resumeData["contact"] = {{"email", contact[0].as<std::string>()},
                           {"location", contact[1].as<std::string>()},
                           {"languages", langArr}};

  // Profile
  auto profile = txn.exec1("SELECT text FROM resume_profile LIMIT 1");
  resumeData["profile"] = profile[0].as<std::string>();

  // Experience
  auto exps = txn.exec(
      "SELECT id, title, company, start_year, end_year, description "
      "FROM resume_experience ORDER BY sort_order");
  json expArr = json::array();
  for (auto const& e : exps) {
    int eid = e["id"].as<int>();
    auto bullets = txn.exec(
        "SELECT bullet FROM resume_experience_bullets WHERE experience_id = " +
        txn.quote(eid) + " ORDER BY sort_order");
    json bArr = json::array();
    for (auto const& b : bullets) {
      bArr.push_back(b[0].as<std::string>());
    }
    expArr.push_back({{"title", e["title"].as<std::string>()},
                      {"company", e["company"].as<std::string>()},
                      {"startYear", e["start_year"].as<std::string>()},
                      {"endYear", e["end_year"].as<std::string>()},
                      {"description", e["description"].as<std::string>()},
                      {"bullets", bArr}});
  }
  resumeData["experience"] = expArr;

  // Education
  auto edus = txn.exec(
      "SELECT degree, school, start_year, end_year "
      "FROM resume_education ORDER BY sort_order");
  json eduArr = json::array();
  for (auto const& e : edus) {
    eduArr.push_back({{"degree", e[0].as<std::string>()},
                      {"school", e[1].as<std::string>()},
                      {"start", e[2].as<std::string>()},
                      {"end", e[3].as<std::string>()}});
  }
  resumeData["education"] = eduArr;

  // Expertise
  auto exps2 =
      txn.exec("SELECT name FROM resume_expertise ORDER BY sort_order");
  json expArr2 = json::array();
  for (auto const& e : exps2) {
    expArr2.push_back(e[0].as<std::string>());
  }
  resumeData["expertise"] = expArr2;

  // References
  auto refs = txn.exec("SELECT name, title FROM resume_references");
  json refArr = json::array();
  for (auto const& r : refs) {
    refArr.push_back(
        {{"name", r[0].as<std::string>()}, {"title", r[1].as<std::string>()}});
  }
  resumeData["references"] = refArr;

  txn.commit();
  crow::response res(resumeData.dump());
  res.add_header("Content-Type", "application/json");
  return res;
}
