# content-model — one vocabulary instead of four

## Why

Lars, 2026-08-01: "fix the database, like make it all connected. a skill for a
project should automatically be in the skill list. current work place should be in
the projects and in cv".

The schema stores the same concepts four times, with nothing joining them. Every one
of the three complaints is a symptom of that.

**Skills and project tags are unrelated tables of the same thing.** `skills` has 14
hand-written rows, `project_languages` has 20 free-text rows, and no key connects
them. What that costs today, straight out of `db/init.sql`:

- tags on projects that the skills window never shows: LVGL, Jetpack Compose,
  ESP-NOW, Matter, PostgreSQL, WebAssembly, gRPC, Protobuf
- skills claimed with no project behind them: Rust, Java, SQL, Bash/Shell, Linux, Git
- `PostgreSQL` and `SQL` are the same skill spelled two ways, and the database has no
  opinion about that

Adding a project cannot update the skills list, because there is nothing to update.

**The map already disagrees with the skills window, by construction.** `buildGraph`
(`frontend/src/wm/graph.ts:33`) builds its tech nodes from `project.languages` only.
The map and the skills window are two views of the same idea drawn from two different
tables, and they will keep drifting.

**`resume_expertise` is a third list** (Embedded C++, Systems programming, Full-stack
web, Docker and Linux). `Cv.tsx` does not render it at all. It is reachable only
through terminal `search`.

**The job exists in the cv and nowhere else.** `resume_experience` has the Digitect
internship; the projects window has no idea it exists; and `about.intro` carries a
hand-typed fourth copy ("Currently interning at Digitect on Java tooling that turns
schema definitions into generated code"). Change jobs and three places need editing,
one of them a prose paragraph.

The frontend is already paying for this. `LANGUAGE_ALIASES` in
`frontend/src/terminal/search.ts:4` maps cpp/js/ts/py/sh onto names, which is a
lookup table compensating for the database having no canonical ones.

## What "connected" has to mean

Three rules, concrete enough to check:

1. **One vocabulary.** A tag on a project is a row in the skills table. There is no
   second list of technology names anywhere in the schema.
2. **The skills window is derived.** It shows what the projects actually use, ordered
   by how much they use it. Skills with no project are a deliberate, marked exception,
   not the accident they are today.
3. **A job is content, like a project.** One row feeds both the projects window and
   the cv, so the two can't disagree.

## Approach

Schema:

- **`skills` becomes canonical**: `id, slug UNIQUE, name, kind, sort_order`, where
  `kind` is `language`, `tool` or `domain`. `slug` is the join key and the stable id
  the frontend's `techId()` currently invents at runtime.
- **`project_skills(project_id, skill_id)`** with a composite primary key replaces
  `project_languages`. A tag that is not a skill row cannot be inserted, which is the
  whole point.
- **`resume_expertise` folds into `skills`** as `kind = 'domain'`. Same list, one
  table, and it stops being invisible.
- **A job becomes a project row.** `projects` gains `kind` (`project` | `work`) and a
  nullable `company`; `resume_experience` disappears and
  `resume_experience_bullets` repoints at `projects(id)`. Digitect then gets tagged
  `Java` through the same join every project uses, and shows up on the map connected
  to it.
- **Years unify on `INT NULL`.** The resume tables use `VARCHAR` with the literal
  string `present`; projects use nullable ints for the same idea. `yearRange()`
  (`frontend/src/windows/years.ts`) already renders null as ongoing, so the cv drops
  its own `${startYear}-${endYear}` formatting and uses it.

API:

- `/api/skills` returns `{slug, name, kind, projectCount}`, ordered by usage. The
  count is what makes the window derived rather than declared.
- `/api/projects` items gain `kind` and `company`, and `languages` becomes `skills`
  (it was never only languages: Docker and ESP-IDF are in there).
- `/api/cv` builds `experience` from projects where `kind = 'work'`, joining the
  bullets. The response shape barely changes; where it comes from changes entirely.

Frontend, all of it small once the api is right:

- `api/types.ts` follows the response shapes, and typecheck finds the rest.
- `Skills.tsx` can group by kind and show usage, since it finally has both.
- `graph.ts` reads `project.skills` instead of `project.languages`; work rows arrive
  as nodes for free. This is the visible payoff, so it is worth checking the map still
  reads well with a job in it.
- `Projects.tsx` has to say a job is a job. A `work` row sitting unlabelled between
  ESRead and StringArt reads as a side project.
- `search.ts` keeps aliases only for genuine shorthand (cpp, js, py). The
  SQL-vs-PostgreSQL kind of alias becomes a data question, not a frontend one.

The bulk of the actual work is the seed rewrite, and that is where the judgement is:
which tags are real skills, which are project detail, and what each one is called.

## Steps

- [ ] **0. Settle the taxonomy.** Write the canonical skill list with kinds, decide
      what happens to Rust / Java / Git / Linux (skills with no project), and decide
      whether PostgreSQL and SQL are one row or two. Everything below is mechanical
      once this is answered.
- [ ] **1. Schema.** New `skills`, `project_skills`, `projects.kind` / `company`,
      bullets repointed, `project_languages` and `resume_experience` /
      `resume_expertise` dropped. Rewrite the seed against the step 0 list.
- [ ] **2. Backend.** `QUERIES::skills` joins for the count, `QUERIES::projects`
      returns skills and the work fields, `QUERIES::cv` reads experience from
      projects. Still `std::expected`, still parameterized.
- [ ] **3. Frontend.** Types, then Skills, Projects, Cv, the map graph and the
      terminal `skills` / `cv` / `search` commands.
- [ ] **4. Verify.** `npm run build` and `npm run lint` green, backend builds, and the
      stack comes up on a re-seeded database. Check the map with a work node in it.

## Decisions

- Nothing settled. Step 0 is the decision.

## Open questions

- **Does a job belong in the projects window at all?** Putting Digitect next to
  ESRead makes a claim about what that list is. The alternative is that `work` rows
  are joined to skills and appear on the map and in the cv, but the projects window
  filters them out. That still satisfies "one row, two views", just not literally in
  the projects list.
- **What happens to the Digitect sentence in `about.intro`?** Either the intro stops
  naming the employer and the cv carries it, or the drift is accepted knowingly.
  Deriving prose from rows is not worth it for one sentence.
- **Should a skill with no project be shown?** "Git" listed with nothing behind it is
  the weakest kind of cv claim, and the join makes that visible for the first time.
- **This collides with `proposed/admin-console`.** That plan adds write endpoints for
  projects, languages and links. Doing it after this one means writing against the
  joined schema, which is less work; doing it first means writing it twice.
- **Re-seeding is the migration.** `db/init.sql` is the seed and `/db reset` wipes and
  re-seeds, which is fine while the content lives in the file. The Pi release
  (`active/release`) needs to know the schema changed, and the moment content becomes
  editable live this stops being free.
