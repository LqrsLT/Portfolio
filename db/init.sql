-- ============================================================
-- Portfolio website database schema
--
-- One vocabulary: a tag on a project is a row in skills. A job is a project row
-- with kind = 'work'. Nothing is spelled two ways in two tables.
-- ============================================================

-- bcrypt and the TOTP hmac live in the database, so the backend needs no crypto
-- library of its own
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

-- The last 30 second step whose code got someone in. A login only succeeds with a
-- newer step, so a code that was seen once cannot be used again. One secret serves
-- the whole site, so this assumes the one account bootstrap makes. Added this way so
-- a database made before the second factor picks it up too.
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT;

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

-- A right password with a wrong code. Only someone who has the password can add a
-- row, and a handful of them in an hour shuts the login for that account.
CREATE TABLE IF NOT EXISTS admin_code_failures (
    id          SERIAL PRIMARY KEY,
    user_id     INT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_code_failures_user ON admin_code_failures (user_id, at);

-- ============================================================
-- Seed data
-- ============================================================

-- About. The employer is not named here on purpose: the job is a row now, and a
-- hand-typed copy of it in prose is the thing that drifts.
INSERT INTO about (intro, email) VALUES
('Computer Science student who likes the low level: C++ on microcontrollers, systems code, and hardware that blinks, spins or renders. Most of my spare time goes into ESP32 projects, among them a 400 LED voxel display and a colour-mixing lamp I built from the driver board up.',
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
('php',                'PHP',                 'language', 9),
('haskell',            'Haskell',             'language', 10),
('html',               'HTML',                'language', 11),
('css',                'CSS',                 'language', 12),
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
('wordpress',          'WordPress',           'tool',     33),
('woocommerce',        'WooCommerce',         'tool',     34),
('tailwind',           'Tailwind CSS',        'tool',     35),
('nginx',              'nginx',               'tool',     36),
('cmake',              'CMake',               'tool',     37),
('freecad',            'FreeCAD',             'tool',     38),
('embedded-cpp',       'Embedded C++',        'domain',   40),
('systems-programming','Systems programming', 'domain',   41),
('full-stack-web',     'Full-stack web',      'domain',   42),
('3d-printing',        '3D printing',         'domain',   43);

-- Projects, and the internship as a work row
INSERT INTO projects (id, slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order) VALUES
(0, 'kalai', 'project', NULL, 2026, 2026, 'Rijschool Kalai',
 'A calmer, phone-first restyle of a driving school''s live web shop.',
 'A restyle of rijschoolkalai.nl, the WordPress and WooCommerce site of a driving school in Waddinxveen that takes real bookings and payments. All of the work lives in a child theme over the vendor theme and was built against a local Docker copy of the live database and uploads, so the owner approved the new look before anything touched production. Most visitors are 17 to 20 and on a phone, so the phone layout got the most attention, while checkout, the package buttons and the contact form kept working throughout. Live since November 2026.',
 0),
(1, 'rgb-lamp', 'project', NULL, 2026, 2026, 'RGB LED Lamp',
 'A colour-mixing lamp on an ESP32-S3, built from the driver board up.',
 'Three Cree emitters, one red, one green and one blue, each on its own PT4115 constant-current driver and dimmed by PWM from an ESP32-S3. The first hand-soldered build killed the board and a driver, which is how I found out the modules ship without input capacitors and with 8 V on the dim pad. The rebuild drives them through optocouplers. The lamp joins Google Home over Matter as a colour light, with each LED as its own dimmable light for tuning the mix. A serial terminal tool runs the bench tests, and a parametric FreeCAD model generates the printed stand with its three adjustable arms, so each light can be aimed at the ceiling where the colours mix.',
 1),
(2, 'volumetric-display', 'project', NULL, 2026, 2026, 'Volumetric Display',
 '400 LEDs wired as a voxel grid running 3D simulations.',
 'A volumetric display driven by an ESP32-S3. Its 400 WS2812 LEDs are physically wired as a clockwise spiral, but the driver hides that, so the seven simulations only ever think in x, y and z across an 8 by 10 by 5 grid. Controlled from a built-in web page, and from Google Home over Matter.',
 2),
(3, 'portfolio-site', 'project', NULL, 2026, 2026, 'This website',
 'The site you are looking at, built as a tiling window manager.',
 'A portfolio shaped like a Hyprland-style desktop. The layout core is plain TypeScript with no React inside it, tiles are template based and animate between arrangements, and every window fetches its own content from a C++ backend (Crow and libpqxx, std::expected end to end) with Postgres behind it. The whole stack runs in Docker on a Raspberry Pi.',
 3),
(4, 'game', 'project', NULL, 2026, 2026, 'Haskell Platformer',
 'A Mario-style 2D platformer written in Haskell.',
 'Final project for the Functional Programming course, built with a classmate. Written in Haskell on Gloss, with levels loaded from plain text files, an infinite level that generates platforms and enemies from a seed as you run right, and save games written to JSON through aeson.',
 4),
(5, 'worldmap', 'project', NULL, 2026, 2026, 'WorldMap',
 'Per-country topographic STLs, ready for the 3D printer.',
 'Generates a printable topographic model of every country from world elevation data. Anything larger than the print bed is split into tiles automatically, and a combined world model is always written as well, so the whole map can be opened in a slicer at once.',
 5),
(7, 'logo', 'project', NULL, 2026, 2026, 'Logo Generator',
 'The mark on this site, generated from exact circular arcs.',
 'A Python generator for the logo on this site. The ring and the four petals are true circular arcs worked out from a few numbers, so no curve in it is placed by eye. The mark is one unbroken stroke, ordered so a draw-on animation never doubles back, which is how the logo here draws itself in. The favicon is the same mark on a dark tile. Every prompt says what its option moves, and colours are checked before they reach the SVG.',
 6),
(6, 'digitect', 'work', 'Digitect', 2024, NULL, 'Software Developer Intern',
 'Java tooling that turns schema definitions into generated code.',
 'Java internship focused on tooling: turning schema definitions into generated code and taking the repetition out of data processing.',
 100);

SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects) + 1);

-- What each project is built out of and which domains it counts toward, by slug
-- rather than by spelling
INSERT INTO project_skills (project_id, skill_id)
SELECT p.id, s.id
FROM (VALUES
    ('kalai',              'php'),
    ('kalai',              'html'),
    ('kalai',              'css'),
    ('kalai',              'wordpress'),
    ('kalai',              'woocommerce'),
    ('kalai',              'docker'),
    ('kalai',              'full-stack-web'),
    ('rgb-lamp',           'cpp'),
    ('rgb-lamp',           'esp-idf'),
    ('rgb-lamp',           'python'),
    ('rgb-lamp',           'matter'),
    ('rgb-lamp',           'cmake'),
    ('rgb-lamp',           'freecad'),
    ('rgb-lamp',           'embedded-cpp'),
    ('rgb-lamp',           'systems-programming'),
    ('rgb-lamp',           '3d-printing'),
    ('volumetric-display', 'cpp'),
    ('volumetric-display', 'esp-idf'),
    ('volumetric-display', 'matter'),
    ('volumetric-display', 'cmake'),
    ('volumetric-display', 'embedded-cpp'),
    ('volumetric-display', 'systems-programming'),
    ('portfolio-site',     'cpp'),
    ('portfolio-site',     'typescript'),
    ('portfolio-site',     'html'),
    ('portfolio-site',     'css'),
    ('portfolio-site',     'react'),
    ('portfolio-site',     'tailwind'),
    ('portfolio-site',     'postgresql'),
    ('portfolio-site',     'docker'),
    ('portfolio-site',     'nginx'),
    ('portfolio-site',     'cmake'),
    ('portfolio-site',     'linux'),
    ('portfolio-site',     'systems-programming'),
    ('portfolio-site',     'full-stack-web'),
    ('game',               'haskell'),
    ('worldmap',           'python'),
    ('worldmap',           '3d-printing'),
    ('logo',               'python'),
    ('digitect',           'java')
) AS t(project_slug, skill_slug)
JOIN projects p ON p.slug = t.project_slug
JOIN skills   s ON s.slug = t.skill_slug;

-- Project links
INSERT INTO project_links (project_id, link_type, label, url) VALUES
(0, 'link', 'rijschoolkalai.nl', 'https://rijschoolkalai.nl'),
(1, 'github', 'LqrsLT/RGB-led-Lamp', 'https://github.com/LqrsLT/RGB-led-Lamp'),
(2, 'github', 'LqrsLT/VolumetricDisplay', 'https://github.com/LqrsLT/VolumetricDisplay'),
(3, 'github', 'LqrsLT/Portfolio', 'https://github.com/LqrsLT/Portfolio'),
(7, 'github', 'LqrsLT/Logo', 'https://github.com/LqrsLT/Logo');

-- What the internship actually involved
INSERT INTO project_bullets (project_id, bullet, sort_order) VALUES
(6, 'Built tools that convert YAML definitions into Java classes', 0),
(6, 'Automated repetitive data processing so it stopped being manual work', 1),
(6, 'Worked inside an enterprise Java codebase alongside the team', 2);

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
('HBO ICT, Computer Science', 'Hogeschool Utrecht', 2023, 2027, 0),
('HAVO Technasium', 'Groene Hart Lyceum, Alphen aan den Rijn', 2018, 2023, 1);
