# Frontend — HARD RULES

React + Vite + Tailwind. These rules govern the remake; the legacy pages predate
them and get replaced, not retrofitted.

## F1. Tailwind first

- Style with Tailwind utilities in JSX. Design tokens (colors, fonts, spacing
  scale) live in `tailwind.config.js` `theme.extend`, not scattered hex values.
- A component-level `.css` file is the exception, only for things utilities can't
  express (complex keyframes, clip-paths). Say why in the PR when you add one.
- No inline `style={{...}}` objects unless the value is genuinely dynamic
  (computed at runtime).

## F2. Component structure

- One folder per component: `src/Components/<Name>/<Name>.jsx`, PascalCase.
- Pages under `src/Pages/<Name>/`. Routes are declared in one place (`main.jsx`).
- Components take props, don't reach into globals. Shared state stays as high as
  needed and no higher.
- No new state-management or UI library without explicit approval. React's own
  hooks are the default.

## F3. Naming

- Components: PascalCase. Hooks: `useCamelCase`. Props and variables: camelCase.
- Event handlers: `handleX` in the owner, `onX` as the prop name.

## F4. Accessibility is not optional

- Semantic elements first: `nav`, `main`, `section`, `button`, `a`. A `div` with
  an `onClick` is not a button.
- Every image has meaningful `alt` (or `alt=""` if decorative).
- Keyboard works: visible focus states, logical tab order.
- Text contrast meets WCAG AA against its background.
- Motion respects `prefers-reduced-motion` — gate non-essential animation on it.

## F5. Responsive, mobile-first

Base styles are the small-screen layout; widen with `sm:`/`md:`/`lg:` variants.
Check both ends before calling UI work done.

## F6. Data fetching

- API calls go through one small client module, not raw `fetch` sprinkled through
  components. Every call handles failure (see error-handling E7–E9).
- The dev server proxies `/api` to the backend — always call relative `/api/...`
  paths, never hardcode a host or port.

## F7. Assets

- Icons as inline SVG or a single sprite, not icon-font packages.
- Images sized and compressed before they enter the repo; no multi-MB originals.

## F8. Design work uses the frontend-design skill

For any visual/UI task, load the `frontend-design` skill (via the claude-kit
plugin) before writing markup. The remake's design direction is tracked in
`.claude/dev/active/website-remake/PLAN.md` — read it so individual pages don't
drift from the agreed look.
