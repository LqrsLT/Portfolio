# content-pass

## Why

Code review on 2026-11-22. Lars asked whether there is enough content to go live. The
answer was yes. The content that is there is good, but a visitor cannot see some of it,
and some of what they can see looks like padding. Mostly Lars's work. The seed edits go
on branch `fix/content-pass`.

## What is wrong

- **Every GitHub link points to a private repo.** Kalai, RGB-led-Lamp,
  VolumetricDisplay, Portfolio, Game and WorldMap were all `PRIVATE` on 2026-11-22, so
  each link is a 404 for a visitor. None of them has a GitHub description either.
- **12 skills have no project behind them:** Rust, Go, Kotlin, Bash/Shell, LVGL,
  ESP-NOW, Jetpack Compose, WebAssembly, gRPC, Protobuf, Linux, Git. Most of them lost
  their projects when ESRead and ESCam were removed in `project-refresh`. With nothing
  under them they read as padding.
- **`/api/cv` serves the two references' names** (`queries.cpp:249`), but no window or
  command shows them. They are public with no benefit to the site.
- **No cv PDF.** The button is hidden until it exists (closed `site-assets/`).

## Before any repo goes public

- **Portfolio contains Lars's home IP.** `proposed/site-over-ssh/EXPOSURE.md` has the
  public IP, the LAN addresses and the Tailscale address. It is in the history of
  `development`, `parked/site-over-ssh`, `parked/terminal-chat` and
  `feat/site-over-ssh`, all pushed. Lars has said he does not want his IP public, so
  this repo cannot simply be flipped to public.
- **Kalai is a client's site** and was built against a local copy of the live
  WooCommerce database and uploads. Before anything is published, confirm that no
  database dump, uploads folder or `wp-config.php` was ever committed. Customer orders
  are personal data. Also ask the owner.
- **Game was built with a classmate** for a course. Ask the classmate, and check the
  course allows publishing a graded project.
- **Every repo:** scan the full history, not just the tree, for keys, tokens, `.env`
  files, `.sql` dumps and IP addresses.

## Approach

- **Lars picks which repos go public.** Each one that does gets a README with one photo
  or GIF and a one-line GitHub description. The hardware projects need the photo most.
  A lamp you cannot see is hard to believe.
- **A repo that stays private loses its link** in `db/init.sql`. A dead link reads
  worse than none. The live-site link for Kalai stays either way.
- **Hide skills with no project, keep the rows.** The admin window tags projects
  against the `skills` table, and the save rejects a tag that is not a row, so deleting
  them would mean SQL the next time a project needs LVGL. One helper filters out
  languages and tools with `projectCount === 0`, used by the Skills window and the
  terminal's `skills` and `find`. Domains stay, since they never have projects.
- **Drop references** from the `/api/cv` payload, the `Cv` type and the seed. "References
  on request" goes in the PDF instead.

## Steps

- [ ] **1. Lars: decide which repos go public.** Recommended: RGB-led-Lamp,
      VolumetricDisplay, WorldMap. Game after asking. Kalai likely stays private.
- [ ] **2. Portfolio: decide how the IP comes out** (see open questions). Until then
      it stays private and its link comes out of the seed.
- [ ] **3. History scan** of each repo before it is flipped (Claude can run this on the
      local clones).
- [ ] **4. Lars: README, photo/GIF, description** for each public repo, then flip it.
- [x] **5. Seed:** remove the links to repos that stay private. Done 2026-11-29: the
      github links for Kalai, Game and WorldMap are out of `db/init.sql`. Kalai keeps
      its live-site link. `ProjectDetail` already hides the links list when it is
      empty, and the terminal never prints project links.
- [x] **6. Hide zero-project skills** in the window and the terminal, with a test for
      the filter. Done 2026-11-29: `frontend/src/windows/visibleSkills.ts`, used by
      the Skills window and the terminal's `skills` and `find`. Tested in
      `visibleSkills.test.ts` and `run.test.ts`. The api and the admin window still
      get the full list.
- [x] **7. Drop references** from the query, the types and the seed. Done 2026-11-29:
      gone from `/api/cv`, the `Cv` type, the test fixtures and the seed. The
      `resume_references` table and its grant in `db/init-role.sh` are gone too.
      An existing database keeps the table until it is dropped by hand.
- Also done 2026-11-29: the addresses in `proposed/site-over-ssh/EXPOSURE.md` are
  placeholders now, ahead of Lars's history rewrite. Nothing else in the tree held
  them.
- Checked 2026-11-29 on a throwaway stack seeded from this branch: `/api/projects`
  has no private github links, `/api/skills` still returns all 27, `/api/cv` has no
  references. The local dev DB was not touched and still needs the manual SQL.
- [ ] **8. Lars: `frontend/public/cv.pdf`**, then flip `CV_PDF_AVAILABLE` in
      `frontend/src/assets.ts`.
- [ ] **9. Re-seed the local DB** the way `project-refresh/` notes describe, and check
      `/api/projects`, `/api/skills` and `/api/cv`. `npm run build` + `npm run lint`,
      and a backend build for the query change.

## Decisions

- Hide the skills in the frontend, not in the API. The admin window needs the full
  list.

## Open questions

Asked on 2026-11-22. Lars wants to tackle them when this plan starts.

- **Which repos go public?** Recommended: RGB-led-Lamp, VolumetricDisplay, WorldMap.
  Game only after asking the classmate and checking the course rules. Kalai probably
  stays private, being a client's site built from a copy of their live shop database.
  Answers step 1.
- **Is it OK to reverse two `project-refresh` decisions?** That plan kept the private
  links ("Lars makes public the ones he wants seen") and kept the skills with no
  projects. Both made sense as temporary states, but the release puts them in front
  of visitors. Answers steps 5 and 6.
- **How to make Portfolio public without the IP.** Two options, both Lars's call and
  both done by Lars, since they need a force push:
  - `git filter-repo --replace-text` over every branch, then force-push. Every hash
    changes, but it is a solo repo, so little breaks.
  - Leave this repo private and publish a fresh repo from a scrubbed snapshot of
    `main` after the release. History stays intact, at the cost of two repos.

  Either way, redact the addresses in EXPOSURE.md first so they do not come back.
- Project imagery on the site itself is still the open question from
  `closed/site-assets/`. This plan only puts photos in the READMEs.

## Answers (Lars, 2026-11-29)

- **Public repos:** RGB-led-Lamp, VolumetricDisplay and Portfolio. WorldMap, Game and
  Kalai stay private, so their GitHub links come out of the seed.
- **Portfolio's IP:** `git filter-repo --replace-text` over every branch, then Lars
  force-pushes. Redact EXPOSURE.md first.
- **Reversing project-refresh:** yes. Drop the private links and hide the skills with
  no project.
- **References:** drop them from `/api/cv`, the `Cv` type and the seed.
