# feedback-pass

## Why

Lars, 2026-12-01, passing on feedback about the live site:

- the cv says "Technische Informatica", Dutch in an English cv. Make it Computer Science.
- make the terminal more feature rich
- a `claude` easter egg that makes the terminal look like Claude Code. No real model, a
  Pi 5 with 8 GB cannot run one. Not listed in `help`. More easter eggs welcome.
- domain skills should be clickable
- more skills, like HTML and CSS
- clicking Java (a work skill) filters the projects window to nothing
- anything else useful or fun is welcome, then run it locally to check

## Approach

- **Content.** "Computer Science" in the seed (about intro, education) and in the pdf.
  The pdf has no source in the repo (headless Chrome print of some html), so its source
  goes in as `cv/cv.html` and the pdf is printed from that with chromium.
- **Skills.** New rows: HTML, CSS, Tailwind CSS, nginx, CMake, FreeCAD, WooCommerce, and
  a 3D printing domain. Only tags the project copy already backs up.
- **Domains get project rows** in `project_skills`, so they have counts and filter like
  any other skill. A chip is clickable when its count is above zero, whatever its kind,
  which also covers the Pi before its migration runs.
- **Work rows join a filtered list.** Unfiltered, the projects window stays projects
  only. Filtered, a job that carries every pick shows too, marked with its company. The
  terminal's `projects --lang` gets the same fix.
- **Detail tags filter too**: the skill chips on a project detail toggle the same pick.
- **Terminal, real features**: a shell prompt, tab completion, did-you-mean on a typo,
  ctrl+l and ctrl+c, `history`, `man`, `echo`, `date`, `whoami`, `exit`, clickable skill
  names in `skills`, a help footer that admits there are hidden commands.
- **Terminal, eggs** (not in help): `claude`, `sudo`, `rm`, `vim` and `:q`, `coffee`,
  `ping`, `cowsay`, `fortune`, `sl`, `xyzzy`, `42`, `hire`, `hello`, and the konami code
  (or `do a barrel roll`) spinning the desktop.
- **The claude mode** is a shell mode, not a model. Welcome box with the mascot, a `>`
  input between rules, a spinner with a made-up verb, output as a tool call
  (`Terminal(projects)` with an elbow under it). Real commands still run. Slash
  commands `/help`, `/clear`, `/model`, `/cost`, `/exit`. Free text gets a canned reply
  that points at a real command. Esc interrupts.
- Pure logic in `terminal/` with tests, the shell stays thin.

## Steps

- [x] 1. Plan on `development`, branch `feat/feedback-pass`.
- [x] 2. Content: seed text, `cv/cv.html`, reprinted `cv.pdf`.
- [x] 3. Skills: seed rows and tags, chips clickable by count, detail chips toggle.
- [x] 4. Work rows in the filtered projects list and in `projects --lang`.
- [x] 5. Terminal features: completion, suggestions, keys, new commands.
- [x] 6. Easter eggs, claude mode, barrel roll.
- [x] 7. `npm run build`, `npm run lint`, `npm test` (295 pass), typecheck. All green.
- [x] 8. Local stack up with the new seed (Lars started docker, 2026-12-01). The API
      through nginx lists 35 skills with domains counted, Computer Science in the cv
      and the pdf, and the served bundle is this branch's build. The migration was
      checked against a throwaway database seeded from `development`: old seed plus
      migration equals the new seed exactly, and a second run changes nothing.
- [ ] 9. After merge: the migration below on the Pi.

## Round 2, Lars checking it locally

- Lars is a full employee at Digitect, not an intern. Title, description, pdf, fixtures.
- The cv window gets an `about` heading over the profile, like experience and education.
- The prompt goes back to a plain `$`.
- Too many commands: `history`, `man`, `echo`, `date`, `whoami` and `exit` come out
  again, with the code only they used (`usage`, the history in the context, the
  close action). Completion, typo hints and the keys stay. The hidden eggs stay.
- The terminal's `cv` reads badly: give it sections and hanging indents so wrapped
  lines stay in their column. Checked by screenshot, not by guessing.

- [x] r2.1 employee everywhere, migration updated and re-tested (old seed plus
      migration equals the new seed again, twice in a row)
- [x] r2.2 cv window heading, plain prompt, commands out
- [x] r2.3 terminal cv layout, screenshot before and after. Headings for about,
      experience and education, the job's description and bullets, every wrapped
      line hangs in its column (`Line.indent`, rendered as a hanging indent in `ch`)
- [x] r2.4 build, lint, tests (293). Rebuilding the docker frontend needs sudo, so
      Lars checks on vite at :5174 against the running backend and database

## Round 3

- **Digitect is current work.** Lars writes mostly Go now and works on EC-API-Design
  (https://ec-api-design.com/en, sales through digitect.io): enterprise architecture
  metadata is modelled as data, message models are cut from that, and API contracts
  are exported as OpenAPI, AsyncAPI, RAML or WSDL. The copy says that much and no
  more. Go gets tagged on the job, the site becomes its link.
- **Java becomes a hidden experience**: out of the description and bullets, still a
  tag on the job, so the Java chip and `projects --lang java` still find it.
- **Whole input, not the first word.** `hello help` greeted and dropped `help`. A
  command now says whether it takes anything after its name. One that does not, given
  more, answers with "did you mean" offering the command and the next word if that
  is a command. In claude mode the same input is free text instead.

- [x] r3.1 Digitect copy, Go tag, link, pdf, migration re-tested (six tables equal to
      the new seed, run twice)
- [x] r3.2 whole input check, tests
- [x] r3.3 ctrl+c gets you out of claude mode, the way Claude Code does it: it clears a
      typed line, and on an empty one says to press it again, which leaves. `vim`
      becomes a mode of its own where ctrl+c does not help: it prints vim's own
      "Type :qa and press <Enter> to exit Vim", and only `:q` and friends get out.
- [x] r3.4 build, lint, tests (302), screenshot of `hello help`, vim with ctrl+c,
      `exit` and `:q`, and the claude exit hint

## Decisions

- The pdf's source lives in the repo now, so the next wording change is an html edit
  and one chromium command, not a hunt.
- Domain tags are data, not a frontend union of tool slugs. One vocabulary, the seed
  already says so.
- `exit` only means something in claude mode, where it leaves. The shell has the
  close button.
- ASCII rule holds in claude mode: the bullet, the elbow and the mascot are CSS and
  inline SVG, not unicode glyphs.
- Tab only completes on a non-empty line. On an empty one it moves focus like
  anywhere else, so the terminal never traps the keyboard.
- Typo hints only know the listed commands, so they never give an egg away.
- Claude mode waits 600 ms before answering anything but a slash command, so the
  spinner is seen. Esc or ctrl+c interrupts it.
- The pdf skill lines gained HTML, CSS, Tailwind CSS, CMake and 3D printing, to match
  the site. The rest of the pdf is the old text with Computer Science in it.
- Claude mode's recent activity is what ran before it opened, frozen in the box.
- `resolve` now only looks at own keys. Typing `constructor` used to find Object's
  and print a type error.

## Pi migration

To run on the Pi's database after the merge. One transaction, safe to run twice, and
the text goes through `replace()` so an admin edit to the intro survives.

```sql
BEGIN;

UPDATE about SET intro = replace(intro, 'Technische Informatica', 'Computer Science');
UPDATE resume_education SET degree = replace(degree, 'Technische Informatica', 'Computer Science');

-- a full employee now, not an intern
UPDATE projects SET title = 'Software Developer'
WHERE slug = 'digitect' AND title = 'Software Developer Intern';

-- what the job is now: Go on EC-API-Design. Java stays a tag only.
UPDATE projects SET
    short_description = 'Go development on EC-API-Design.',
    long_description = 'Software development, mostly in Go, on EC-API-Design: a tool that keeps APIs in line with an enterprise architecture by modelling the data first and exporting the API contracts from those models, as OpenAPI, AsyncAPI, RAML or WSDL.'
WHERE slug = 'digitect';
DELETE FROM project_bullets
WHERE project_id = (SELECT id FROM projects WHERE slug = 'digitect')
  AND bullet IN (
    'Built tools that convert YAML definitions into Java classes',
    'Automated repetitive data processing so it stopped being manual work',
    'Worked inside an enterprise Java codebase alongside the team');

INSERT INTO project_links (project_id, link_type, label, url)
SELECT id, 'link', 'ec-api-design.com', 'https://ec-api-design.com/en'
FROM projects
WHERE slug = 'digitect'
  AND NOT EXISTS (
    SELECT 1 FROM project_links pl
    JOIN projects p ON p.id = pl.project_id
    WHERE p.slug = 'digitect' AND pl.url = 'https://ec-api-design.com/en');

INSERT INTO skills (slug, name, kind, sort_order) VALUES
('html',        'HTML',         'language', 11),
('css',         'CSS',          'language', 12),
('woocommerce', 'WooCommerce',  'tool',     34),
('tailwind',    'Tailwind CSS', 'tool',     35),
('nginx',       'nginx',        'tool',     36),
('cmake',       'CMake',        'tool',     37),
('freecad',     'FreeCAD',      'tool',     38),
('3d-printing', '3D printing',  'domain',   43)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO project_skills (project_id, skill_id)
SELECT p.id, s.id
FROM (VALUES
    ('kalai',              'html'),
    ('kalai',              'css'),
    ('kalai',              'woocommerce'),
    ('kalai',              'full-stack-web'),
    ('rgb-lamp',           'cmake'),
    ('rgb-lamp',           'freecad'),
    ('rgb-lamp',           'embedded-cpp'),
    ('rgb-lamp',           'systems-programming'),
    ('rgb-lamp',           '3d-printing'),
    ('volumetric-display', 'cmake'),
    ('volumetric-display', 'embedded-cpp'),
    ('volumetric-display', 'systems-programming'),
    ('portfolio-site',     'html'),
    ('portfolio-site',     'css'),
    ('portfolio-site',     'tailwind'),
    ('portfolio-site',     'nginx'),
    ('portfolio-site',     'cmake'),
    ('portfolio-site',     'linux'),
    ('portfolio-site',     'systems-programming'),
    ('portfolio-site',     'full-stack-web'),
    ('worldmap',           '3d-printing'),
    ('digitect',           'go')
) AS t(project_slug, skill_slug)
JOIN projects p ON p.slug = t.project_slug
JOIN skills   s ON s.slug = t.skill_slug
ON CONFLICT DO NOTHING;

COMMIT;
```

The new `cv.pdf` ships with the frontend image, nothing to do for it on the Pi.

## Open questions

- none. Docker here needs sudo in a real terminal, `!` from the Claude prompt has no
  tty for the password.
