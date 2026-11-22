-- ============================================================
-- Portfolio website database schema
--
-- One vocabulary: a tag on a project is a row in skills. A job is a project row
-- with kind = 'work'. Nothing is spelled two ways in two tables.
-- ============================================================

-- bcrypt lives in the database, so the backend needs no crypto library of its own
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- About / profile info shown on the home page
CREATE TABLE IF NOT EXISTS about (
    id          SERIAL PRIMARY KEY,
    intro       TEXT NOT NULL,
    email       VARCHAR(255) NOT NULL
);

-- The one list of technologies and domains. Everything else joins to this.
CREATE TABLE IF NOT EXISTS skills (
    id          SERIAL PRIMARY KEY,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    kind        VARCHAR(20)  NOT NULL DEFAULT 'tool'
                CHECK (kind IN ('language', 'tool', 'domain')),
    sort_order  INT NOT NULL DEFAULT 0
);

-- Projects and jobs. A job is the same shape with a company on it.
CREATE TABLE IF NOT EXISTS projects (
    id                  SERIAL PRIMARY KEY,
    slug                VARCHAR(100) NOT NULL UNIQUE,
    kind                VARCHAR(20)  NOT NULL DEFAULT 'project'
                        CHECK (kind IN ('project', 'work')),
    company             VARCHAR(255),
    start_year          INT,
    end_year            INT,
    title               VARCHAR(255) NOT NULL,
    short_description   TEXT NOT NULL,
    long_description    TEXT NOT NULL,
    sort_order          INT NOT NULL DEFAULT 0
);

-- The join that makes the skills window derived rather than declared. A tag that
-- is not a skill row cannot be inserted, which is the whole point.
CREATE TABLE IF NOT EXISTS project_skills (
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    skill_id    INT NOT NULL REFERENCES skills(id)   ON DELETE CASCADE,
    PRIMARY KEY (project_id, skill_id)
);

-- External links per project
CREATE TABLE IF NOT EXISTS project_links (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    link_type   VARCHAR(20) NOT NULL DEFAULT 'link',   -- 'link' or 'github'
    label       VARCHAR(255) NOT NULL,
    url         VARCHAR(512) NOT NULL
);

-- What a job did, in bullets. Projects may have them too, nothing stops it.
CREATE TABLE IF NOT EXISTS project_bullets (
    id          SERIAL PRIMARY KEY,
    project_id  INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    bullet      TEXT NOT NULL,
    sort_order  INT NOT NULL DEFAULT 0
);

-- Resume data that is not a project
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

CREATE TABLE IF NOT EXISTS resume_education (
    id          SERIAL PRIMARY KEY,
    degree      VARCHAR(255) NOT NULL,
    school      VARCHAR(255) NOT NULL,
    start_year  INT,
    end_year    INT,
    sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_references (
    id      SERIAL PRIMARY KEY,
    name    VARCHAR(255) NOT NULL,
    title   VARCHAR(255) NOT NULL
);

-- ============================================================
-- Admin
--
-- The only part of the site that writes. No account is seeded: the backend makes
-- one from ADMIN_USER and ADMIN_PASSWORD on first start if the table is empty, so
-- the password lives in the environment and never in this file.
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_users (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The token itself is never stored, only its digest, so a dump of this table
-- cannot be replayed as a login.
CREATE TABLE IF NOT EXISTS admin_sessions (
    id          SERIAL PRIMARY KEY,
    token_hash  TEXT NOT NULL UNIQUE,
    user_id     INT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS admin_sessions_expires ON admin_sessions (expires_at);

-- Every attempt, good or bad, so a burst from one address can be counted
CREATE TABLE IF NOT EXISTS admin_login_attempts (
    id          SERIAL PRIMARY KEY,
    source      VARCHAR(64) NOT NULL,
    at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_login_attempts_source ON admin_login_attempts (source, at);

-- every attempt first deletes what has fallen out of the window, which is this index
CREATE INDEX IF NOT EXISTS admin_login_attempts_at ON admin_login_attempts (at);

-- ============================================================
-- Seed data
-- ============================================================

-- About. The employer is not named here on purpose: the job is a row now, and a
-- hand-typed copy of it in prose is the thing that drifts.
INSERT INTO about (intro, email) VALUES
('Technische Informatica student who likes the low level: C++ on microcontrollers, systems code, and hardware that blinks, spins or renders. Most of my spare time goes into ESP32 projects, among them an e-reader that shows one word at a time and a six-board rig that fires five cameras at the same instant.',
 'LarsTokkie@gmail.com');

-- Skills. Ordered within a kind; the api orders by how much they are used.
INSERT INTO skills (slug, name, kind, sort_order) VALUES
('cpp',                'C++',                 'language', 1),
('rust',               'Rust',                'language', 2),
('go',                 'Go',                  'language', 3),
('python',             'Python',              'language', 4),
('kotlin',             'Kotlin',              'language', 5),
('java',               'Java',                'language', 6),
('typescript',         'TypeScript',          'language', 7),
('bash',               'Bash/Shell',          'language', 8),
('esp-idf',            'ESP-IDF',             'tool',     20),
('lvgl',               'LVGL',                'tool',     21),
('esp-now',            'ESP-NOW',             'tool',     22),
('matter',             'Matter',              'tool',     23),
('jetpack-compose',    'Jetpack Compose',     'tool',     24),
('react',              'React',               'tool',     25),
('webassembly',        'WebAssembly',         'tool',     26),
('grpc',               'gRPC',                'tool',     27),
('protobuf',           'Protobuf',            'tool',     28),
('postgresql',         'PostgreSQL',          'tool',     29),
('docker',             'Docker',              'tool',     30),
('linux',              'Linux',               'tool',     31),
('git',                'Git',                 'tool',     32),
('embedded-cpp',       'Embedded C++',        'domain',   40),
('systems-programming','Systems programming', 'domain',   41),
('full-stack-web',     'Full-stack web',      'domain',   42);

-- Projects, and the internship as a work row
INSERT INTO projects (id, slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order) VALUES
(0, 'esread', 'project', NULL, 2026, NULL, 'ESRead',
 'ESP32-S3 reader that plays books one word at a time.',
 'A handheld device that reads books RSVP-style, flashing a single word at a time so your eyes never travel across the page. C++23 on ESP-IDF, driving a 1.91 inch AMOLED panel through LVGL. The boot splash and reading strip run on real hardware; the book parsers and the intake path are the current work. Around 470 commits so far, the largest thing I have built.',
 0),
(1, 'esread-android', 'project', NULL, 2026, NULL, 'ESRead Android',
 'The phone app that pairs with the reader and ships books to it.',
 'Kotlin and Jetpack Compose companion for ESRead. It pairs with the device over BLE, provisions its Wi-Fi, and then pushes books over the LAN at home or over BLE anywhere else. PDFs are converted to plain text on the phone, which also computes the word counts the reader uses to show progress.',
 1),
(2, 'escam', 'project', NULL, 2026, NULL, 'ESCam',
 'Six ESP32-S3 boards firing five cameras at the same instant.',
 'A multi-camera capture rig. One master broadcasts an ESP-NOW trigger, five OV5640 slaves arranged around the subject fire simultaneously, and the master collects the JPEGs and serves them to a phone over its own Wi-Fi access point. A single source tree builds both roles, chosen at build time. No cloud, no internet, no swapping cards between boards.',
 2),
(3, 'volumetric-display', 'project', NULL, 2026, 2026, 'Volumetric Display',
 '400 LEDs wired as a voxel grid running 3D simulations.',
 'A volumetric display driven by an ESP32-S3. Its 400 WS2812 LEDs are physically wired as a clockwise spiral, but the driver hides that, so the six simulations only ever think in x, y and z across an 8 by 10 by 5 grid. Controlled from a built-in web page, and from Google Home over Matter.',
 3),
(4, 'portfolio-site', 'project', NULL, 2026, NULL, 'This website',
 'The site you are looking at, built as a tiling window manager.',
 'A portfolio shaped like a Hyprland-style desktop. The layout core is plain TypeScript with no React inside it, tiles are template based and animate between arrangements, and every window fetches its own content from a C++ backend (Crow and libpqxx, std::expected end to end) with Postgres behind it. The whole stack runs in Docker on a Raspberry Pi.',
 4),
(5, 'stringart', 'project', NULL, 2026, 2026, 'StringArt',
 'Turns a photograph into a single thread wound between pins.',
 'Image to string art, solved in the browser. The solver is Go compiled to WebAssembly so the heavy loop runs on the visitor''s machine instead of a server, wrapped in a React and Vite frontend and shipped as a container.',
 5),
(6, 'worldmap', 'project', NULL, 2026, 2026, 'WorldMap',
 'Per-country topographic STLs, ready for the 3D printer.',
 'Generates a printable topographic model of every country from world elevation data. Anything larger than the print bed is split into tiles automatically, and a combined world model is always written as well, so the whole map can be opened in a slicer at once.',
 6),
(7, 'copybot', 'project', NULL, 2026, 2026, 'copybot',
 'Copy-trading bot that mirrors profitable wallets, on paper.',
 'Picks trader wallets off a public leaderboard, filters out market makers and one-off lottery winners, then mirrors whatever survives, scaled to its own equity. It rebalances only when drift leaves a band, so fees do not eat the edge, and because it replicates a desired state rather than replaying events, a restart or a missed update costs nothing. Leverage caps, per-coin caps and a kill switch included. Runs on paper against live market data.',
 7),
(8, 'flux', 'project', NULL, 2025, 2026, 'Flux',
 'A clipboard that follows me between machines.',
 'A C++ service that syncs clipboard content across the machines I use, over bidirectional gRPC streams with a protobuf contract covering text, images and files. Boost.Asio underneath, built with CMake and vcpkg, shipped in a container.',
 8),
(9, 'digitect', 'work', 'Digitect', 2024, NULL, 'Software Developer Intern',
 'Java tooling that turns schema definitions into generated code.',
 'Java internship focused on tooling: turning schema definitions into generated code and taking the repetition out of data processing.',
 100);

SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects) + 1);

-- What each project is built out of, by slug rather than by spelling
INSERT INTO project_skills (project_id, skill_id)
SELECT p.id, s.id
FROM (VALUES
    ('esread',             'cpp'),
    ('esread',             'esp-idf'),
    ('esread',             'lvgl'),
    ('esread-android',     'kotlin'),
    ('esread-android',     'jetpack-compose'),
    ('escam',              'cpp'),
    ('escam',              'esp-idf'),
    ('escam',              'esp-now'),
    ('volumetric-display', 'cpp'),
    ('volumetric-display', 'esp-idf'),
    ('volumetric-display', 'matter'),
    ('portfolio-site',     'cpp'),
    ('portfolio-site',     'typescript'),
    ('portfolio-site',     'react'),
    ('portfolio-site',     'postgresql'),
    ('portfolio-site',     'docker'),
    ('stringart',          'go'),
    ('stringart',          'webassembly'),
    ('stringart',          'react'),
    ('stringart',          'docker'),
    ('worldmap',           'python'),
    ('copybot',            'python'),
    ('flux',               'cpp'),
    ('flux',               'grpc'),
    ('flux',               'protobuf'),
    ('flux',               'docker'),
    ('digitect',           'java')
) AS t(project_slug, skill_slug)
JOIN projects p ON p.slug = t.project_slug
JOIN skills   s ON s.slug = t.skill_slug;

-- Project links
INSERT INTO project_links (project_id, link_type, label, url) VALUES
(0, 'github', 'ESRead/ESRead', 'https://github.com/ESRead/ESRead'),
(1, 'github', 'ESRead/ESRead-Android', 'https://github.com/ESRead/ESRead-Android'),
(2, 'github', 'LqrsLT/ESCam', 'https://github.com/LqrsLT/ESCam'),
(3, 'github', 'LqrsLT/VolumetricDisplay', 'https://github.com/LqrsLT/VolumetricDisplay'),
(4, 'github', 'LqrsLT/Portfolio', 'https://github.com/LqrsLT/Portfolio'),
(5, 'github', 'LqrsLT/StringArt', 'https://github.com/LqrsLT/StringArt'),
(6, 'github', 'LqrsLT/WorldMap', 'https://github.com/LqrsLT/WorldMap'),
(7, 'github', 'LqrsLT/copybot', 'https://github.com/LqrsLT/copybot'),
(8, 'github', 'LqrsLT/Flux', 'https://github.com/LqrsLT/Flux');

-- What the internship actually involved
INSERT INTO project_bullets (project_id, bullet, sort_order) VALUES
(9, 'Built tools that convert YAML definitions into Java classes', 0),
(9, 'Automated repetitive data processing so it stopped being manual work', 1),
(9, 'Worked inside an enterprise Java codebase alongside the team', 2);

-- Resume contact
INSERT INTO resume_contact (id, email, location) VALUES
(1, 'LarsTokkie@gmail.com', 'Zuid-Holland, Netherlands');

INSERT INTO resume_languages (contact_id, language) VALUES
(1, 'Dutch (native)'),
(1, 'English (fluent)');

-- Resume profile
INSERT INTO resume_profile (text) VALUES
('Systems and embedded developer in training. I am happiest close to the metal: C++23 on ESP32 hardware, careful error handling, and code that keeps working when the network does not. I like finishing things rather than demoing them, which usually means going all the way from the firmware and the wire protocol up to the app or the website that talks to it.');

-- Resume education
INSERT INTO resume_education (degree, school, start_year, end_year, sort_order) VALUES
('HBO ICT, Technische Informatica', 'Hogeschool Utrecht', 2023, 2027, 0),
('HAVO Technasium', 'Groene Hart Lyceum, Alphen aan den Rijn', 2018, 2023, 1);

-- Resume references
INSERT INTO resume_references (name, title) VALUES
('Marcel Grauwen', 'Owner, Digitect'),
('Thomas Nieboer', 'Product Owner');
