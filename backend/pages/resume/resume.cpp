#include <map>
#include <nlohmann/json.hpp>
#include <string>
#include "crow.h"

using json = nlohmann::json;

crow::response resume() {
    json resumeData = {
        {"contact",
         {{"email", "Contact@LarsTokkie.nl"},
          {"location", "Zuid-Holland, Nederland"},
          {"languages", {"Nederlands (Moedertaal)", "Engels (Vloeiend)"}}}},
        {"profile",
         "Enthousiaste en oplossingsgerichte programmeur met een passie voor zowel low-level talen "
         "zoals C++ en Rust als het integreren van software met hardware. Ervaren in het "
         "ontwikkelen van efficiënte oplossingen voor uiteenlopende uitdagingen — van eenvoudige, "
         "repetitieve processen tot complexe problemen die een doordachte aanpak vereisen."},
        {"experience",
         json::array({{{"title", "Stage Software Ontwikkelaar"},
                       {"company", "Digitect"},
                       {"startYear", "2024"},
                       {"endYear", "heden"},
                       {"description",
                        "Stage bij Digitect met focus op Java-ontwikkeling. Betrokken bij het "
                        "maken van tools voor het omzetten van YAML-bestanden naar Java-klassen."},
                       {"bullets",
                        json::array({"Tools ontwikkeld voor het verwerken van YAML naar Java code",
                                     "Processen geautomatiseerd om data efficiënter te verwerken",
                                     "Samengewerkt aan enterprise-level Java-applicaties"})}}})},
        {"education", json::array({{{"degree", "HBO ICT Technische Informatica"},
                                    {"school", "Hogeschool Utrecht"},
                                    {"start", "2023"},
                                    {"end", "2027"}},
                                   {{"degree", "HAVO Technasium"},
                                    {"school", "Groene Hart Lyceum, Alphen aan den Rijn"},
                                    {"start", "2018"},
                                    {"end", "2023"}}})},
        {"expertise", json::array({"C++", "Go", "Web Development"})},
        {"references", json::array({{{"name", "Marcel Grauwen"}, {"title", "Eigenaar Digitect"}},
                                    {{"name", "Thomas Nieboer"}, {"title", "Product Owner"}}})}};
    
                                    return crow::response(resumeData.dump());
}
