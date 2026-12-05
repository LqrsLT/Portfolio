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

-- About. A blank line starts a new paragraph, here and in every long description.
-- The intro names the job, so a new job means an edit here too.
INSERT INTO about (intro, email) VALUES
('I''m a Computer Science student at Hogeschool Utrecht, graduating in 2027, and a software developer at Digitect. There I write Go on EC-API-Design, a tool that models an organisation''s data and generates its API contracts from those models.

I like working a level or two above the hardware. Right now that means integrations: getting two systems to agree on what a message looks like, and keeping that agreement while both of them change. For work I''d rather write Go or Rust. Both compile like C++, with a lot less to get wrong around memory and the build.

C++ is still what I write for fun. Most of my spare time goes into ESP32 projects, like a 400 LED voxel display and a colour-mixing lamp I built from the driver board up. Both join Google Home over Matter and run without a cloud account. The backend of this site is C++ too, running in Docker on a Raspberry Pi.',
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
('javascript',         'JavaScript',          'language', 13),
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
('raspberry-pi',       'Raspberry Pi',        'tool',     39),
('onnx-runtime',       'ONNX Runtime',        'tool',     40),
('webgpu',             'WebGPU',              'tool',     41),
('nextjs',             'Next.js',             'tool',     42),
('freertos',           'FreeRTOS',            'tool',     43),
('openapi',            'OpenAPI',             'tool',     44),
('asyncapi',           'AsyncAPI',            'tool',     45),
('svg',                'SVG',                 'tool',     46),
-- domains last, so a project's chips read languages, then tools, then domains
('embedded-cpp',       'Embedded C++',        'domain',   80),
('systems-programming','Systems programming', 'domain',   81),
('full-stack-web',     'Full-stack web',      'domain',   82),
('3d-printing',        '3D printing',         'domain',   83),
('integrations',       'APIs and integrations', 'domain', 84),
('local-ai',           'Local AI',            'domain',   85),
('electronics',        'Electronics',         'domain',   86),
('web-security',       'Web security',        'domain',   87),
('functional-programming', 'Functional programming', 'domain', 88),
('gis',                'GIS',                 'domain',   89),
('testing',            'Automated testing',   'domain',   90);

-- Projects, and the job as a work row
INSERT INTO projects (id, slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order) VALUES
(0, 'kalai', 'project', NULL, 2026, 2026, 'Rijschool Kalai',
 'A calmer, phone-first restyle of a driving school''s live web shop.',
 'A restyle of rijschoolkalai.nl, the WordPress and WooCommerce site of a driving school in Waddinxveen. The site takes real bookings and payments, so it had to keep working the whole time I was changing it. Live since November 2026.

The owner wanted a calmer site that works on a phone. Most students are 17 to 20 and book from one, so the phone layout got the most attention, while checkout, the package buttons and the contact form kept working throughout.

This was client work on a shop with paying customers, so I kept my hands off production. All of the work lives in a child theme over the vendor theme, so a theme update cannot wipe it. I built it against a local Docker copy of the live database and uploads, and the owner approved each change on that copy before anything touched the real shop.',
 0),
(8, 'myreadest', 'project', NULL, 2026, 2026, 'MyReadest',
 'A Readest fork that reads books aloud with an offline neural voice.',
 'A fork of Readest, an open-source ebook reader, that reads books aloud with Kokoro, a neural text-to-speech model that runs on the device itself: on the GPU through WebGPU, or on the CPU through WebAssembly. The model downloads once, then it works offline and for free. Each word lights up as it is spoken, and the audio is saved as MP3, so a whole book can be downloaded ahead. On my phone it installs as its own Android app, MyReadest.

I listen to books on my phone. With Kokoro set up as Android''s system voice, Readest stalled after every sentence, because it hands the system voice one sentence at a time with nothing prepared ahead. Built into the app, Kokoro goes through Readest''s buffered player, which prepares up to three minutes of audio ahead, and I download chapters before I listen. My PC''s GPU makes them faster than the phone can, and the audio reaches the phone over WebDAV through my Raspberry Pi.

Readest gets dozens of commits a week, so I kept my edits to its own files small and put the rest in new ones. Kokoro is one more provider behind the interface Readest already uses for its other voices. The model had surprises of its own: on the GPU, long sentences came out as gibberish, and past about 510 tokens it silently dropped the rest. The app now cuts long sentences at clause breaks and joins the pieces with a short pause.',
 1),
(1, 'rgb-lamp', 'project', NULL, 2026, 2026, 'RGB LED Lamp',
 'A colour-mixing lamp on an ESP32-S3, built from the driver board up.',
 'A colour-mixing lamp. Three Cree emitters, one red, one green and one blue, each sit on their own PT4115 constant-current driver, and an ESP32-S3 dims them by PWM. A parametric FreeCAD model generates the printed stand. Its three adjustable arms aim each light at the ceiling, and the colours mix where the beams overlap.

I wanted a lamp that Google Home controls with no cloud account and no vendor app, so it joins over Matter on the local network. It shows up as one colour light, with each LED as its own dimmable light for tuning the mix. A serial terminal tool I wrote in Python runs the bench tests.

The first hand-soldered build killed the board and a driver. Measuring afterwards showed that the modules ship without input capacitors and put 8 V on the dim pad. The rebuild drives every driver through an optocoupler, and since then I measure a module before I wire it to anything.',
 2),
(2, 'volumetric-display', 'project', NULL, 2026, 2026, 'Volumetric Display',
 '400 LEDs wired as a voxel grid running 3D simulations.',
 'A volumetric display: 400 WS2812 LEDs in an 8 by 10 by 5 grid of voxels, driven by an ESP32-S3. It runs seven animations, among them fire, rain, an aurora and a lava lamp. You control it from Google Home over Matter, or from a web page and a small JSON API it serves on the local network.

I wrote it on plain ESP-IDF with no Arduino layer. That kept it light and put me in front of what Arduino hides: the RMT peripheral that clocks out the LED data, FreeRTOS tasks, and saving the mode and brightness to flash so they survive a reboot.

The LEDs are wired as a spiral that changes direction up each column. One mapping function in the driver hides that, so every simulation thinks only in x, y and z, and a new animation never has to know about the wiring. Google Home has no screen for Matter''s mode select, so I gave each animation its own switch, and turning one on turns the others off.',
 3),
(3, 'portfolio-site', 'project', NULL, 2026, 2026, 'This website',
 'The site you are looking at, built as a tiling window manager.',
 'A portfolio shaped like a Hyprland-style desktop, since a tiling window manager is what I work in every day. Windows tile, drag and animate between layouts, and a terminal answers commands about the site.

The layout core is plain TypeScript with no React inside it, so the tiling logic has tests of its own. Every window fetches its content from a C++ backend on Crow and libpqxx, with std::expected for every error, and Postgres behind it. An admin console behind a password and a TOTP code lets me edit the content without writing SQL.

I built it to have one place that shows my work, and to run a whole stack myself, from the code to the server it runs on. It lives in Docker on a Raspberry Pi behind a Cloudflare tunnel. Hosting it myself meant doing the work a platform would do for me: a database role that can only run the queries the site needs, rate limits on the login, security headers, and a Lighthouse pass to keep it quick on a phone.',
 4),
(4, 'game', 'project', NULL, 2026, 2026, 'Haskell Platformer',
 'A Mario-style 2D platformer written in Haskell.',
 'Final project for the Functional Programming course, built with a classmate in Haskell on Gloss. Levels load from plain text files, an endless level generates platforms and enemies from a seed as you run right, and save games go to JSON through aeson.

Haskell gives you no mutable state to lean on. The whole game is one value, pure functions for the physics, the player and the enemies step it forward each frame, and only the level files and the save games touch IO. I still split code that way when I can. The layout core and the terminal of this site are pure logic with a thin layer around them.',
 5),
(5, 'worldmap', 'project', NULL, 2026, 2026, 'WorldMap',
 'Per-country topographic STLs, ready for the 3D printer.',
 'A Python tool that turns world elevation data into a printable topographic model of every country. Anything larger than the print bed gets split into tiles, and the tool always writes a combined world model as well, so the whole map opens in a slicer at once.

I built it to print a world map for the wall. It also writes out the size of the finished map, so I could order a frame that fits. It was my first project with map data: projecting the earth onto a flat bed, clipping an elevation raster to each country''s border, and turning the result into a mesh a slicer accepts.',
 6),
(7, 'logo', 'project', NULL, 2026, 2026, 'Logo Generator',
 'The mark on this site, generated from exact circular arcs.',
 'A Python generator for the logo on this site. The ring and the four petals are true circular arcs worked out from a few numbers, so no curve in it is placed by eye. The favicon is the same mark on a dark tile.

The mark is one unbroken stroke, ordered so a draw-on animation never doubles back, which is how the logo here draws itself in. Every prompt in the generator says what its option moves, and it checks colours before they reach the SVG, so I change the mark by changing a number.',
 7),
(6, 'digitect', 'work', 'Digitect', 2024, NULL, 'Software Developer',
 'Go development on EC-API-Design.',
 'Software development, mostly in Go, on EC-API-Design: a tool that keeps APIs in line with an enterprise architecture by modelling the data first and exporting the API contracts from those models, as OpenAPI, AsyncAPI, RAML or WSDL.

This job got me into integration work. When every team builds against contracts generated from one shared model, their systems agree on the data before anyone writes a client, and a change to the model reaches every contract at once.',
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
    ('myreadest',          'typescript'),
    ('myreadest',          'react'),
    ('myreadest',          'docker'),
    ('myreadest',          'integrations'),
    ('myreadest',          'javascript'),
    ('myreadest',          'bash'),
    ('myreadest',          'webassembly'),
    ('myreadest',          'linux'),
    ('myreadest',          'raspberry-pi'),
    ('myreadest',          'onnx-runtime'),
    ('myreadest',          'webgpu'),
    ('myreadest',          'nextjs'),
    ('myreadest',          'local-ai'),
    ('myreadest',          'testing'),
    ('rgb-lamp',           'cpp'),
    ('rgb-lamp',           'esp-idf'),
    ('rgb-lamp',           'python'),
    ('rgb-lamp',           'matter'),
    ('rgb-lamp',           'cmake'),
    ('rgb-lamp',           'freecad'),
    ('rgb-lamp',           'embedded-cpp'),
    ('rgb-lamp',           'systems-programming'),
    ('rgb-lamp',           '3d-printing'),
    ('rgb-lamp',           'electronics'),
    ('volumetric-display', 'cpp'),
    ('volumetric-display', 'esp-idf'),
    ('volumetric-display', 'matter'),
    ('volumetric-display', 'cmake'),
    ('volumetric-display', 'embedded-cpp'),
    ('volumetric-display', 'systems-programming'),
    ('volumetric-display', 'integrations'),
    ('volumetric-display', 'freertos'),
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
    ('portfolio-site',     'integrations'),
    ('portfolio-site',     'raspberry-pi'),
    ('portfolio-site',     'web-security'),
    ('portfolio-site',     'testing'),
    ('game',               'haskell'),
    ('game',               'functional-programming'),
    ('worldmap',           'python'),
    ('worldmap',           '3d-printing'),
    ('worldmap',           'gis'),
    ('worldmap',           'testing'),
    ('logo',               'python'),
    ('logo',               'svg'),
    ('digitect',           'go'),
    ('digitect',           'integrations'),
    ('digitect',           'openapi'),
    ('digitect',           'asyncapi'),
    -- the job started in Java. It is kept as a tag only, so the Java chip and
    -- projects --lang java still find it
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
(7, 'github', 'LqrsLT/Logo', 'https://github.com/LqrsLT/Logo'),
(6, 'link', 'ec-api-design.com', 'https://ec-api-design.com/en');

-- Resume contact
INSERT INTO resume_contact (id, email, location) VALUES
(1, 'LarsTokkie@gmail.com', 'Zuid-Holland, Netherlands');

INSERT INTO resume_languages (contact_id, language) VALUES
(1, 'Dutch (native)'),
(1, 'English (fluent)');

-- Resume profile
INSERT INTO resume_profile (text) VALUES
('Software engineer and Computer Science student. At Digitect I write Go on EC-API-Design, which generates an organisation''s API contracts from its data models. Integration work is what I enjoy most right now: APIs, message contracts, and the code between two systems that have to agree on their data. For work I prefer Go or Rust. At home I write C++ for ESP32 hardware, and I take a project all the way from the firmware to the app or page that talks to it.');

-- Resume education
INSERT INTO resume_education (degree, school, start_year, end_year, sort_order) VALUES
('HBO ICT, Computer Science', 'Hogeschool Utrecht', 2023, 2027, 0),
('HAVO Technasium', 'Groene Hart Lyceum, Alphen aan den Rijn', 2018, 2023, 1);
