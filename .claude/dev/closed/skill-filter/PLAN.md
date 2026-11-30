# skill-filter

## Why

Lars, 2026-11-30: "it might be nice to have the skills clickable and that then the
projects filters on those skills, you can select multiple". Picking C++, Python,
ESP-IDF and Matter leaves only the rgb lamp; C++, ESP-IDF and Matter leaves the 3d
printer and the rgb lamp. So several picks narrow the list: a project shows only if
it carries every picked skill (AND, not OR).

## Decisions

- **AND filter.** From the examples above.
- **State lives in `Desk`**, one `readonly string[]` of skill slugs handed to Skills
  (to toggle) and Projects (to filter). Not in the wm reducer and not persisted: it is
  a view of the content, not layout, and a reload starting unfiltered is expected.
- **Only languages and tools are clickable.** Domains have no projects, a toggle on
  them could only ever empty the list.
- **Chips become `button`s with `aria-pressed`**, the same pattern as the bar's
  terminal button. Pressed reads as accent border and text.
- **Projects shows what it is filtered by** with a clear button, and an empty state
  when no project carries all picks. The windows stay wm-ignorant: they take props.
- The matching is a pure function in `windows/` with a unit test.

## Steps

- [ ] 1. `windows/filterProjects.ts` + test: AND match on skill slugs.
- [ ] 2. Skills: chips to toggle buttons, `selected` + `onToggle` props.
- [ ] 3. Projects: `filter` + `onClear` props, filter line, empty state.
- [ ] 4. Desk: hold the state, wire both windows. Desktop test clicking a skill.
- [ ] 5. `npm run build`, `npm run lint`, `npm test`.

## Later, if wanted

- On mobile skills sits below projects, so a tap filters a list out of view.
  Scrolling projects into view on a tap would fix it; left out until it bothers.
