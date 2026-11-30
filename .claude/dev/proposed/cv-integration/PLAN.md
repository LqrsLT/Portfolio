# cv-integration - C++ still, plus the integration work at Digitect

## Why

Lars, 2026-11-29: "i still like C++ but also do a lot of integration work by digitect
and my next stage will be the same".

The cv and the site tell one story today: an embedded and systems developer, close to
the metal. That is half of it. Most of the paid work at Digitect is integration, and
the next internship will be integration too. A reader who only sees ESP32 projects
and "Java tooling" misses the work Lars does most, and that his next internship
builds on.

The goal is two equal lines, not a swap: C++ and systems as what he enjoys, and
integration as what he does professionally. The projects stay as they are.

## Where the cv lives

All of it is seed data in `db/init.sql`, served by `/api/cv` and the content routes:

- `about.intro`: the first thing the site says. Today it is only low level and ESP32.
- `resume_profile.text`: the cv summary. Today it is "systems and embedded developer
  in training, happiest close to the metal".
- The `digitect` row in `projects` (kind `work`): the title "Software Developer
  Intern", 2024 to now, a short and long description about Java code generation
  from schemas.
- Its `project_bullets`: three bullets on YAML-to-Java tools, automating data
  processing, and working in an enterprise Java codebase.
- Its `project_skills`: only `java`.
- `skills`: nothing integration-shaped. There are no APIs, message formats or
  integration platforms, and there is no "integration" domain.
- Later, `frontend/public/cv.pdf` (content-pass step 8), which must tell the same
  story as the site.

The Pi's database is not live with the remake yet, so editing the seed is enough.
After the release, these edits would need the admin window. Bullets and skills
have no editor there yet (`proposed/admin-editors/`).

## Approach

- **Profile and intro say both things.** One sentence on C++ and systems as the
  craft, and one on integration as the day job: connecting systems, data mapping,
  APIs. No buzzword list.
- **Digitect gets rewritten from what Lars actually does.** The description and
  bullets cover the integration work: which systems, which direction the data
  flows, what broke and got fixed. The code generation work stays as one bullet,
  since it is real and fits integration (schemas in, code out).
- **The title matches the contract.** If the role is no longer an intern role
  (student job, part time), say that. Otherwise keep it.
- **The next internship goes in once it is confirmed**, as its own `work` row with
  a start date and no end, or as one line in the profile until it starts.
- **Skills follow the work.** Add only what the bullets back up, tagged on the
  Digitect row so `projectCount` is not zero. Add a domain like
  "Systems integration" next to "Embedded C++" and "Systems programming".
  `content-pass` hides languages and tools with no project, so anything untagged
  disappears anyway.
- **English, same voice as the rest of the seed.** Short, concrete, first person in
  the profile, no em dashes.

## Steps

- [ ] **0. Ask Lars the open questions below**, then branch `feat/cv-integration` off
      `development`.
- [ ] **1. Lars: a short brain dump** of the Digitect work. Systems, protocols,
      tools, one or two things he is proud of. Claude turns it into bullets and
      Lars corrects them.
- [ ] **2. Profile and intro** rewritten in `db/init.sql` (`resume_profile`, `about`).
- [ ] **3. Digitect row:** title, years, short and long description, bullets,
      skill tags.
- [ ] **4. Skills:** new rows for the integration tools and the domain, with sort
      orders that fit the current numbering.
- [ ] **5. Next internship** row or profile line, if confirmed.
- [ ] **6. Check the frontend** for text that assumes the old story: the Skills
      window's domain grouping, the terminal's `whoami`/`cv`/`skills` output and
      their tests. Update the tests that pin strings.
- [ ] **7. Re-seed the local DB** (see `closed/project-refresh/` for how), check
      `/api/cv`, `/api/projects`, `/api/skills` and the site on :3305.
      `npm run build`, `npm run lint` and the tests are green.
- [ ] **8. cv.pdf** (Lars, with `content-pass` step 8) uses the same profile and
      bullets.

## Coordination

- `content-pass` also edits `db/init.sql`: links, references and hidden skills. Do
  that branch first, or rebase on it. The two touch different rows, so the
  conflicts stay small.
- The references stay dropped (content-pass answer). "References on request" goes
  in the PDF.

## Open questions

Held until the work starts. Each has a recommendation, not an answer.

- **What does the integration work involve?** Which systems get connected (ERP,
  webshops, CRMs, internal tools), in which language (Java still, or others), and
  with what (REST, SOAP, message queues, file feeds, an integration platform)? This
  decides the bullets and the skills. Answers steps 1, 3 and 4.
- **What is the role now?** Still an internship since 2024, or a student or part
  time job? Recommend the title says what the contract says.
- **The next internship:** is it the graduation internship (afstudeerstage),
  starting when, and is it at Digitect? Recommend a line in the profile now and a
  row once it starts.
- **Which comes first in the headline?** "C++ developer who also does integration",
  or "integration developer who loves C++"? Recommend integration first on the cv,
  since that is the job applications will be judged on, and C++ first on the site's
  intro, since that is what the projects show.
- **Do the embedded-only skills stay prominent?** ESP-IDF, Matter and Embedded C++
  are backed by projects, so they stay. The question is order in the Skills window.
  Recommend leaving the order to `projectCount` as today.
