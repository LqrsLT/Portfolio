-- Pi migration for recruiter-copy. It brings the live database from main's seed to the
-- content of this branch's db/init.sql: the new copy, MyReadest, and the new skills.
-- Generated from the difference between the two seeds, and checked by running it on a
-- database seeded from main's init.sql. Safe to run twice.
--
-- Run on the Pi from the clone, once the release is deployed:
--   docker compose --env-file .env -f deploy/pi.compose.yml exec -T portfolio-db \
--       psql -U portfolio -d portfolio -v ON_ERROR_STOP=1 \
--       < .claude/dev/closed/recruiter-copy/pi-migration.sql

BEGIN;

-- the about window's intro
UPDATE about SET intro = 'I''m a Computer Science student at Hogeschool Utrecht, graduating in 2027, and a software developer at Digitect. There I write Go on EC-API-Design, a tool that models an organisation''s data and generates its API contracts from those models.

I like working a level or two above the hardware. Right now that means integrations: getting two systems to agree on what a message looks like, and keeping that agreement while both of them change. For work I''d rather write Go or Rust. Both compile like C++, with a lot less to get wrong around memory and the build.

C++ is still what I write for fun. Most of my spare time goes into ESP32 projects, like a 400 LED voxel display and a colour-mixing lamp I built from the driver board up. Both join Google Home over Matter and run without a cloud account. The backend of this site is C++ too, running in Docker on a Raspberry Pi.';

-- the cv window's profile
UPDATE resume_profile SET text = 'Software engineer and Computer Science student. At Digitect I write Go on EC-API-Design, which generates an organisation''s API contracts from its data models. Integration work is what I enjoy most right now: APIs, message contracts, and the code between two systems that have to agree on their data. For work I prefer Go or Rust. At home I write C++ for ESP32 hardware, and I take a project all the way from the firmware to the app or page that talks to it.';

-- skills that moved
UPDATE skills SET sort_order = 80 WHERE slug = 'embedded-cpp';
UPDATE skills SET sort_order = 81 WHERE slug = 'systems-programming';
UPDATE skills SET sort_order = 82 WHERE slug = 'full-stack-web';
UPDATE skills SET sort_order = 83 WHERE slug = '3d-printing';

-- new skills
INSERT INTO skills (slug, name, kind, sort_order) VALUES
('raspberry-pi', 'Raspberry Pi', 'tool', 39),
('onnx-runtime', 'ONNX Runtime', 'tool', 40),
('webgpu', 'WebGPU', 'tool', 41),
('freertos', 'FreeRTOS', 'tool', 43),
('openapi', 'OpenAPI', 'tool', 44),
('asyncapi', 'AsyncAPI', 'tool', 45),
('svg', 'SVG', 'tool', 46),
('integrations', 'APIs and integrations', 'domain', 84),
('local-ai', 'Local AI', 'domain', 85),
('electronics', 'Electronics', 'domain', 86),
('web-security', 'Web security', 'domain', 87),
('functional-programming', 'Functional programming', 'domain', 88),
('gis', 'GIS', 'domain', 89),
('testing', 'Automated testing', 'domain', 90)
ON CONFLICT (slug) DO NOTHING;

-- kalai
UPDATE projects SET long_description = 'A restyle of rijschoolkalai.nl, the WordPress and WooCommerce site of a driving school in Waddinxveen. The site takes real bookings and payments, so it had to keep working the whole time I was changing it. Live since November 2026.

The owner wanted a calmer site that works on a phone. Most students are 17 to 20 and book from one, so the phone layout got the most attention, while checkout, the package buttons and the contact form kept working throughout.

This was client work on a shop with paying customers, so I kept my hands off production. All of the work lives in a child theme over the vendor theme, so a theme update cannot wipe it. I built it against a local Docker copy of the live database and uploads, and the owner approved each change on that copy before anything touched the real shop.' WHERE slug = 'kalai';

-- new project: myreadest
INSERT INTO projects (slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order) VALUES
('myreadest',
 'project',
 NULL,
 2026,
 2026,
 'MyReadest',
 'A Readest fork that reads books aloud with an offline neural voice.',
 'A fork of Readest, an open-source ebook reader, that reads books aloud with Kokoro, a neural text-to-speech model that runs on the device itself: on the GPU through WebGPU, or on the CPU through WebAssembly. The model downloads once, then it works offline and for free. Each word lights up as it is spoken, and the audio is saved as MP3, so a whole book can be downloaded ahead. On my phone it installs as its own Android app, MyReadest.

I listen to books on my phone. With Kokoro set up as Android''s system voice, Readest stalled after every sentence, because it hands the system voice one sentence at a time with nothing prepared ahead. Built into the app, Kokoro goes through Readest''s buffered player, which prepares up to three minutes of audio ahead, and I download chapters before I listen. My PC''s GPU makes them faster than the phone can, and the audio reaches the phone over WebDAV through my Raspberry Pi.

Readest gets dozens of commits a week, so I kept my edits to its own files small and put the rest in new ones. Kokoro is one more provider behind the interface Readest already uses for its other voices. The model had surprises of its own: on the GPU, long sentences came out as gibberish, and past about 510 tokens it silently dropped the rest. The app now cuts long sentences at clause breaks and joins the pieces with a short pause.',
 1)
ON CONFLICT (slug) DO NOTHING;

-- rgb-lamp
UPDATE projects SET long_description = 'A colour-mixing lamp. Three Cree emitters, one red, one green and one blue, each sit on their own PT4115 constant-current driver, and an ESP32-S3 dims them by PWM. A parametric FreeCAD model generates the printed stand. Its three adjustable arms aim each light at the ceiling, and the colours mix where the beams overlap.

I wanted a lamp that Google Home controls with no cloud account and no vendor app, so it joins over Matter on the local network. It shows up as one colour light, with each LED as its own dimmable light for tuning the mix. A serial terminal tool I wrote in Python runs the bench tests.

The first hand-soldered build killed the board and a driver. Measuring afterwards showed that the modules ship without input capacitors and put 8 V on the dim pad. The rebuild drives every driver through an optocoupler, and since then I measure a module before I wire it to anything.', sort_order = 2 WHERE slug = 'rgb-lamp';

-- volumetric-display
UPDATE projects SET long_description = 'A volumetric display: 400 WS2812 LEDs in an 8 by 10 by 5 grid of voxels, driven by an ESP32-S3. It runs seven animations, among them fire, rain, an aurora and a lava lamp. You control it from Google Home over Matter, or from a web page and a small JSON API it serves on the local network.

I wrote it on plain ESP-IDF with no Arduino layer. That kept it light and put me in front of what Arduino hides: the RMT peripheral that clocks out the LED data, FreeRTOS tasks, and saving the mode and brightness to flash so they survive a reboot.

The LEDs are wired as a spiral that changes direction up each column. One mapping function in the driver hides that, so every simulation thinks only in x, y and z, and a new animation never has to know about the wiring. Google Home has no screen for Matter''s mode select, so I gave each animation its own switch, and turning one on turns the others off.', sort_order = 3 WHERE slug = 'volumetric-display';

-- portfolio-site
UPDATE projects SET long_description = 'A portfolio shaped like a Hyprland-style desktop, since a tiling window manager is what I work in every day. Windows tile, drag and animate between layouts, and a terminal answers commands about the site.

The layout core is plain TypeScript with no React inside it, so the tiling logic has tests of its own. Every window fetches its content from a C++ backend on Crow and libpqxx, with std::expected for every error, and Postgres behind it. An admin console behind a password and a TOTP code lets me edit the content without writing SQL.

I built it to have one place that shows my work, and to run a whole stack myself, from the code to the server it runs on. It lives in Docker on a Raspberry Pi behind a Cloudflare tunnel. Hosting it myself meant doing the work a platform would do for me: a database role that can only run the queries the site needs, rate limits on the login, security headers, and a Lighthouse pass to keep it quick on a phone.', sort_order = 4 WHERE slug = 'portfolio-site';

-- game
UPDATE projects SET long_description = 'Final project for the Functional Programming course, built with a classmate in Haskell on Gloss. Levels load from plain text files, an endless level generates platforms and enemies from a seed as you run right, and save games go to JSON through aeson.

Haskell gives you no mutable state to lean on. The whole game is one value, pure functions for the physics, the player and the enemies step it forward each frame, and only the level files and the save games touch IO. I still split code that way when I can. The layout core and the terminal of this site are pure logic with a thin layer around them.', sort_order = 5 WHERE slug = 'game';

-- worldmap
UPDATE projects SET long_description = 'A Python tool that turns world elevation data into a printable topographic model of every country. Anything larger than the print bed gets split into tiles, and the tool always writes a combined world model as well, so the whole map opens in a slicer at once.

I built it to print a world map for the wall. It also writes out the size of the finished map, so I could order a frame that fits. It was my first project with map data: projecting the earth onto a flat bed, clipping an elevation raster to each country''s border, and turning the result into a mesh a slicer accepts.', sort_order = 6 WHERE slug = 'worldmap';

-- logo
UPDATE projects SET long_description = 'A Python generator for the logo on this site. The ring and the four petals are true circular arcs worked out from a few numbers, so no curve in it is placed by eye. The favicon is the same mark on a dark tile.

The mark is one unbroken stroke, ordered so a draw-on animation never doubles back, which is how the logo here draws itself in. Every prompt in the generator says what its option moves, and it checks colours before they reach the SVG, so I change the mark by changing a number.', sort_order = 7 WHERE slug = 'logo';

-- digitect
UPDATE projects SET long_description = 'Software development, mostly in Go, on EC-API-Design: a tool that keeps APIs in line with an enterprise architecture by modelling the data first and exporting the API contracts from those models, as OpenAPI, AsyncAPI, RAML or WSDL.

This job got me into integration work. When every team builds against contracts generated from one shared model, their systems agree on the data before anyone writes a client, and a change to the model reaches every contract at once.' WHERE slug = 'digitect';

-- new tags, by slug so the ids on the Pi do not matter
INSERT INTO project_skills (project_id, skill_id)
SELECT p.id, s.id
FROM (VALUES
    ('digitect', 'asyncapi'),
    ('digitect', 'integrations'),
    ('digitect', 'openapi'),
    ('game', 'functional-programming'),
    ('logo', 'svg'),
    ('myreadest', 'bash'),
    ('myreadest', 'docker'),
    ('myreadest', 'integrations'),
    ('myreadest', 'linux'),
    ('myreadest', 'local-ai'),
    ('myreadest', 'onnx-runtime'),
    ('myreadest', 'raspberry-pi'),
    ('myreadest', 'react'),
    ('myreadest', 'testing'),
    ('myreadest', 'typescript'),
    ('myreadest', 'webassembly'),
    ('myreadest', 'webgpu'),
    ('portfolio-site', 'integrations'),
    ('portfolio-site', 'raspberry-pi'),
    ('portfolio-site', 'testing'),
    ('portfolio-site', 'web-security'),
    ('rgb-lamp', 'electronics'),
    ('volumetric-display', 'freertos'),
    ('volumetric-display', 'integrations'),
    ('worldmap', 'gis'),
    ('worldmap', 'testing')
) AS t(project_slug, skill_slug)
JOIN projects p ON p.slug = t.project_slug
JOIN skills   s ON s.slug = t.skill_slug
ON CONFLICT DO NOTHING;

COMMIT;
