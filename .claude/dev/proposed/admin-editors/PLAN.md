# admin-editors

## Why

Left over from `closed/admin-console/` (PR #12). The admin window shipped as an editor
for project rows only. Two of its "still open" items are not tracked anywhere else:

- **Skills, links and bullets have no editor.** The form only sends the `Draft` fields
  in `windows/adminDraft.ts`: slug, kind, company, title, years, the two descriptions,
  and tags picked from the skills that already exist. A new skill, a project's github
  or live link, or a job's cv bullets still mean editing `db/init.sql` and
  re-seeding. Once the Pi's database is live it won't re-run the seed, so these
  become edits nobody can make without SQL.
- **The window's forms have no tests.** `adminDraft.test.ts` pins the body shape, which
  catches the absent-key contract that the delete-on-save bug broke. Nothing renders
  `Admin.tsx` itself: login, the save and delete failure states, and the skill chips.

Not blocking the release. Do it after the Pi is live, when content edits there are real.

## Approach

- **Links and bullets go on the project form.** The backend already takes them:
  `/api/admin/projects` replaces the table when the key is there and leaves it alone
  when it's absent. So this is mostly frontend work. Add `links` and `bullets` to
  `Draft` and only send them once the user has touched them, so an untouched form
  still leaves them alone.
- **Skills get their own small list**: add, rename, delete. That needs new admin
  routes (`/api/admin/skills`) with the same session check, validation and neutral
  errors as the project routes. Deleting a skill that projects still use needs a
  decision: refuse it with a `409`, or drop the tags.
- **Tests with testing-library**, which is already a dev dependency (`useApi.test.tsx`,
  `Map.test.tsx` use it). Mock the api client and cover login failure, a save that
  fails, a delete that fails, and toggling a chip from the keyboard.

## Steps

- [ ] **1. Frontend tests** for the window as it is today, before changing it.
- [ ] **2. Links and bullets** on the project form, with the touched-only send.
- [ ] **3. Skill routes** in the backend, parameterized and validated.
- [ ] **4. Skill list** in the admin window.
- [ ] **5. Verify:** `npm run build`, `npm run lint`, the backend build, and a pass
      against the running stack.

## Open questions

- Deleting a skill that is still in use: refuse, or untag?
- Should skills edit their category and order too, or just name and slug?
- Is the about text worth an editor as well, or does it change too rarely?
