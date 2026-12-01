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

- [ ] 1. Plan on `development`, branch `feat/feedback-pass`.
- [ ] 2. Content: seed text, `cv/cv.html`, reprinted `cv.pdf`.
- [ ] 3. Skills: seed rows and tags, chips clickable by count, detail chips toggle.
- [ ] 4. Work rows in the filtered projects list and in `projects --lang`.
- [ ] 5. Terminal features: completion, suggestions, keys, new commands.
- [ ] 6. Easter eggs, claude mode, barrel roll.
- [ ] 7. `npm run build`, `npm run lint`, `npm test`, typecheck.
- [ ] 8. Local stack up with the new seed, Lars checks it.
- [ ] 9. After merge: the migration below on the Pi.

## Decisions

- The pdf's source lives in the repo now, so the next wording change is an html edit
  and one chromium command, not a hunt.
- Domain tags are data, not a frontend union of tool slugs. One vocabulary, the seed
  already says so.
- `exit` closes the terminal in the shell, and leaves claude mode inside it.
- ASCII rule holds in claude mode: the bullet, the elbow and the mascot are CSS and
  inline SVG, not unicode glyphs.

## Pi migration

To run on the Pi's database after the merge, in one transaction. Filled in once the seed
is final.

## Open questions

- none yet
