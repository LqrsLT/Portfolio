-- ============================================================
-- Portfolio website database schema
-- ============================================================

-- About / profile info shown on the home page
CREATE TABLE IF NOT EXISTS about (
    id          SERIAL PRIMARY KEY,
    intro       TEXT NOT NULL,
    email       VARCHAR(255) NOT NULL
);

-- Skills listed on the home page
CREATE TABLE IF NOT EXISTS skills (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

-- Projects shown on home (boxes) and project page
CREATE TABLE IF NOT EXISTS projects (
    id                  SERIAL PRIMARY KEY,
    slug                VARCHAR(100) NOT NULL UNIQUE,
    start_year          INT,
    end_year            INT,
    title               VARCHAR(255) NOT NULL,
    short_description   TEXT,
    long_description    TEXT,
    image_path          VARCHAR(512) DEFAULT '',
    alt_image           VARCHAR(255) DEFAULT '',
    sort_order          INT NOT NULL DEFAULT 0
);

-- Languages / tags per project
CREATE TABLE IF NOT EXISTS project_languages (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL
);

-- External links per project
CREATE TABLE IF NOT EXISTS project_links (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    link_type   VARCHAR(20) NOT NULL DEFAULT 'link',   -- 'link' or 'github'
    label       VARCHAR(255) NOT NULL,
    url         VARCHAR(512) NOT NULL
);

-- Resume data
CREATE TABLE IF NOT EXISTS resume_contact (
    id          SERIAL PRIMARY KEY,
    email       VARCHAR(255) NOT NULL,
    location    VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_languages (
    id              SERIAL PRIMARY KEY,
    contact_id      INT NOT NULL REFERENCES resume_contact(id) ON DELETE CASCADE,
    language        VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_profile (
    id      SERIAL PRIMARY KEY,
    text    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_experience (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    company     VARCHAR(255) NOT NULL,
    start_year  VARCHAR(20) NOT NULL,
    end_year    VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_experience_bullets (
    id              SERIAL PRIMARY KEY,
    experience_id   INT NOT NULL REFERENCES resume_experience(id) ON DELETE CASCADE,
    bullet          TEXT NOT NULL,
    sort_order      INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_education (
    id          SERIAL PRIMARY KEY,
    degree      VARCHAR(255) NOT NULL,
    school      VARCHAR(255) NOT NULL,
    start_year  VARCHAR(20) NOT NULL,
    end_year    VARCHAR(20) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_expertise (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_references (
    id      SERIAL PRIMARY KEY,
    name    VARCHAR(255) NOT NULL,
    title   VARCHAR(255) NOT NULL
);

-- ============================================================
-- Seed data
-- ============================================================

-- About
INSERT INTO about (intro, email) VALUES
('Technische Informatica student who likes the low level: C++ on microcontrollers, systems code, and hardware that blinks, spins or renders. Currently interning at Digitect on Java tooling that turns schema definitions into generated code. Most of my spare time goes into ESP32 projects, among them an e-reader that shows one word at a time and a six-board rig that fires five cameras at the same instant.',
 'LarsTokkie@gmail.com');

-- Skills
INSERT INTO skills (name, sort_order) VALUES
('C++', 1), ('Rust', 2), ('Go', 3), ('Python', 4), ('Kotlin', 5), ('Java', 6),
('TypeScript', 7), ('React', 8), ('SQL', 9), ('Bash/Shell', 10),
('ESP-IDF', 11), ('Docker', 12), ('Linux', 13), ('Git', 14);

-- Projects
INSERT INTO projects (id, slug, start_year, end_year, title, short_description, long_description, image_path, alt_image, sort_order) VALUES
(0, 'esread', 2026, NULL, 'ESRead',
 'ESP32-S3 reader that plays books one word at a time.',
 'A handheld device that reads books RSVP-style, flashing a single word at a time so your eyes never travel across the page. C++23 on ESP-IDF, driving a 1.91 inch AMOLED panel through LVGL. The boot splash and reading strip run on real hardware; the book parsers and the intake path are the current work. Around 470 commits so far, the largest thing I have built.',
 '', '', 0),
(1, 'esread-android', 2026, NULL, 'ESRead Android',
 'The phone app that pairs with the reader and ships books to it.',
 'Kotlin and Jetpack Compose companion for ESRead. It pairs with the device over BLE, provisions its Wi-Fi, and then pushes books over the LAN at home or over BLE anywhere else. PDFs are converted to plain text on the phone, which also computes the word counts the reader uses to show progress.',
 '', '', 1),
(2, 'escam', 2026, NULL, 'ESCam',
 'Six ESP32-S3 boards firing five cameras at the same instant.',
 'A multi-camera capture rig. One master broadcasts an ESP-NOW trigger, five OV5640 slaves arranged around the subject fire simultaneously, and the master collects the JPEGs and serves them to a phone over its own Wi-Fi access point. A single source tree builds both roles, chosen at build time. No cloud, no internet, no swapping cards between boards.',
 '', '', 2),
(3, 'volumetric-display', 2026, 2026, 'Volumetric Display',
 '400 LEDs wired as a voxel grid running 3D simulations.',
 'A volumetric display driven by an ESP32-S3. Its 400 WS2812 LEDs are physically wired as a clockwise spiral, but the driver hides that, so the six simulations only ever think in x, y and z across an 8 by 10 by 5 grid. Controlled from a built-in web page, and from Google Home over Matter.',
 '', '', 3),
(4, 'portfolio-site', 2026, NULL, 'This website',
 'The site you are looking at, built as a tiling window manager.',
 'A portfolio shaped like a Hyprland-style desktop. The layout core is plain TypeScript with no React inside it, tiles are template based and animate between arrangements, and every window fetches its own content from a C++ backend (Crow and libpqxx, std::expected end to end) with Postgres behind it. The whole stack runs in Docker on a Raspberry Pi.',
 '', '', 4),
(5, 'stringart', 2026, 2026, 'StringArt',
 'Turns a photograph into a single thread wound between pins.',
 'Image to string art, solved in the browser. The solver is Go compiled to WebAssembly so the heavy loop runs on the visitor''s machine instead of a server, wrapped in a React and Vite frontend and shipped as a container.',
 '', '', 5),
(6, 'worldmap', 2026, 2026, 'WorldMap',
 'Per-country topographic STLs, ready for the 3D printer.',
 'Generates a printable topographic model of every country from world elevation data. Anything larger than the print bed is split into tiles automatically, and a combined world model is always written as well, so the whole map can be opened in a slicer at once.',
 '', '', 6),
(7, 'copybot', 2026, 2026, 'copybot',
 'Copy-trading bot that mirrors profitable wallets, on paper.',
 'Picks trader wallets off a public leaderboard, filters out market makers and one-off lottery winners, then mirrors whatever survives, scaled to its own equity. It rebalances only when drift leaves a band, so fees do not eat the edge, and because it replicates a desired state rather than replaying events, a restart or a missed update costs nothing. Leverage caps, per-coin caps and a kill switch included. Runs on paper against live market data.',
 '', '', 7),
(8, 'flux', 2025, 2026, 'Flux',
 'A clipboard that follows me between machines.',
 'A C++ service that syncs clipboard content across the machines I use, over bidirectional gRPC streams with a protobuf contract covering text, images and files. Boost.Asio underneath, built with CMake and vcpkg, shipped in a container.',
 '', '', 8);

SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects) + 1);

-- Project languages
INSERT INTO project_languages (project_id, name) VALUES
(0, 'C++'), (0, 'ESP-IDF'), (0, 'LVGL'),
(1, 'Kotlin'), (1, 'Jetpack Compose'),
(2, 'C++'), (2, 'ESP-IDF'), (2, 'ESP-NOW'),
(3, 'C++'), (3, 'ESP-IDF'), (3, 'Matter'),
(4, 'C++'), (4, 'TypeScript'), (4, 'React'), (4, 'PostgreSQL'), (4, 'Docker'),
(5, 'Go'), (5, 'WebAssembly'), (5, 'React'),
(6, 'Python'),
(7, 'Python'),
(8, 'C++'), (8, 'gRPC'), (8, 'Protobuf');

-- Project links
INSERT INTO project_links (project_id, link_type, label, url) VALUES
(0, 'github', 'ESRead/ESRead', 'https://github.com/ESRead/ESRead'),
(1, 'github', 'ESRead/ESRead-Android', 'https://github.com/ESRead/ESRead-Android'),
(2, 'github', 'LarsLT/ESCam', 'https://github.com/LarsLT/ESCam'),
(3, 'github', 'LarsLT/VolumetricDisplay', 'https://github.com/LarsLT/VolumetricDisplay'),
(4, 'github', 'LarsLT/Portfolio', 'https://github.com/LarsLT/Portfolio'),
(5, 'github', 'LarsLT/StringArt', 'https://github.com/LarsLT/StringArt'),
(6, 'github', 'LarsLT/WorldMap', 'https://github.com/LarsLT/WorldMap'),
(7, 'github', 'LarsLT/copybot', 'https://github.com/LarsLT/copybot'),
(8, 'github', 'LarsLT/Flux', 'https://github.com/LarsLT/Flux');

-- Resume contact
INSERT INTO resume_contact (id, email, location) VALUES
(1, 'LarsTokkie@gmail.com', 'Zuid-Holland, Netherlands');

INSERT INTO resume_languages (contact_id, language) VALUES
(1, 'Dutch (native)'),
(1, 'English (fluent)');

-- Resume profile
INSERT INTO resume_profile (text) VALUES
('Systems and embedded developer in training. I am happiest close to the metal: C++23 on ESP32 hardware, careful error handling, and code that keeps working when the network does not. I like finishing things rather than demoing them, which usually means going all the way from the firmware and the wire protocol up to the app or the website that talks to it.');

-- Resume experience
INSERT INTO resume_experience (id, title, company, start_year, end_year, description, sort_order) VALUES
(1, 'Software Developer Intern', 'Digitect', '2024', 'present',
 'Java internship focused on tooling: turning schema definitions into generated code and taking the repetition out of data processing.', 0);

INSERT INTO resume_experience_bullets (experience_id, bullet, sort_order) VALUES
(1, 'Built tools that convert YAML definitions into Java classes', 0),
(1, 'Automated repetitive data processing so it stopped being manual work', 1),
(1, 'Worked inside an enterprise Java codebase alongside the team', 2);

-- Resume education
INSERT INTO resume_education (degree, school, start_year, end_year, sort_order) VALUES
('HBO ICT, Technische Informatica', 'Hogeschool Utrecht', '2023', '2027', 0),
('HAVO Technasium', 'Groene Hart Lyceum, Alphen aan den Rijn', '2018', '2023', 1);

-- Resume expertise
INSERT INTO resume_expertise (name, sort_order) VALUES
('Embedded C++', 0), ('Systems programming', 1), ('Full-stack web', 2),
('Docker and Linux', 3);

-- Resume references
INSERT INTO resume_references (name, title) VALUES
('Marcel Grauwen', 'Owner, Digitect'),
('Thomas Nieboer', 'Product Owner');
