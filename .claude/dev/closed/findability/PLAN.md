# findability

## Why

Lars, 2026-11-30, the day the site went live: "how is the findability of this
website, we did a lot of work with that for karims website, might as well do it for
our own 2". The checklist is the one Kalai went through (`Oud/Kalai/.claude/dev/done/`
`findability`, `findability-build`, `seo-sweep`, `seo-theme-side`), cut down to what
a one page portfolio actually has.

## Audit of the live site, 2026-11-30

Measured with curl and a headless chromium render of https://larstokkie.com.

| Item | State |
|---|---|
| Crawlers let in | **Yes.** Googlebot, GPTBot, ClaudeBot and PerplexityBot all get a 200 |
| Title, meta description, `lang` | Present. Title is the bare name |
| One `h1` | Yes, "Hi, I'm Lars." in About |
| Heading outline | Window titles are plain `span`s, so the `h2`s under them (`languages`, `experience`) float without a parent. Project titles are not headings at all |
| `alt` text | No content images on the page; logo and icons are `aria-hidden` |
| robots.txt | **Missing.** Falls through to the SPA and returns `index.html` |
| sitemap.xml | **Missing**, same fallback |
| Canonical | **Missing** |
| Open Graph | Title and description only. **No `og:image`, no `og:url`**, twitter card is `summary` |
| Structured data | **None.** No `Person` |
| Content without javascript | **None.** The body is an empty `#root`. Google renders javascript and sees the about, project list, skills and cv. GPTBot, ClaudeBot, PerplexityBot and link previews do not, so to them the site is two sentences of meta |
| Project descriptions | Only rendered after a click, and the deep link is a hash (`/#esread`), which search engines fold into `/`. No crawler sees them |
| https | Served, but **`http://` answers 200 instead of redirecting**, and there is no HSTS header. Two indexable copies of the site |
| `www.` | Does not resolve. Fine, as long as nothing links to it |
| Cloudflare | Puts a hidden `/cdn-cgi/content` link in the page, the bot trap. Normal crawlers ignore it |

## Steps

Ours to build, on `fix/findability`:

- [x] **1. `robots.txt`** allowing everything, with a `Sitemap:` line. Static, in
      `frontend/public/`. Check nginx serves it as `text/plain`.
- [x] **2. `sitemap.xml`** with the one url. Static, same folder.
- [x] **3. Head tags** in `frontend/index.html`: canonical, `og:url`, `og:image` with
      its size, `og:site_name`, `twitter:card` to `summary_large_image`, a title that
      says what Lars does and not only his name.
- [x] **4. Share image**, 1200 x 630 png in the site's own look (logo, name, one
      line), rendered once and compressed, in `frontend/public/`.
- [x] **5. `Person` json-ld** in `index.html`: name, url, job title, email, GitHub in
      `sameAs`, Hogeschool Utrecht in `alumniOf`, the domains in `knowsAbout`. Static,
      so it is a second copy of a few facts that live in the database. Recorded as a
      known divergence.
- [x] **6. `/llms.txt` from the database.** A backend route that writes about,
      projects with their descriptions and links, skills and the cv as markdown, and
      an nginx location that serves it at `/llms.txt`. This is the one piece that
      gives a non-javascript reader the actual content, so it is worth more than the
      rest together. Built from the same queries the api uses, so it never drifts.
- [x] ~~**7. Heading outline.**~~ Dropped: a window title as `h2` puts the one `h1` under an `h2` called "about", which is a worse outline. The windows already carry `aria-label`.
      Was: Window titles become `h2`, the group headings under them
      `h3`. Accessibility is 100 already, this is for the outline a crawler reads.
- [x] **8. Verify**: `npm run build` and lint, backend docker build, then curl every
      new path on the local stack for status and content type, and validate the
      json-ld.

Lars's, outside the repo:

- [x] **9. Cloudflare: Always Use HTTPS** (SSL/TLS, Edge Certificates) so `http://`
      redirects. ~~**HSTS** on the same screen once https is known good.~~ Dropped on
      Lars's word: the redirect is what stops the duplicate copy, and HSTS is hard to
      take back if https ever breaks.
- [x] **10. Google Search Console and Bing Webmaster Tools.** Verify the domain with a
      DNS TXT record in Cloudflare, submit `https://larstokkie.com/sitemap.xml`, ask
      for indexing.
- [ ] **11. Links in.** Put larstokkie.com as the website on the GitHub profile and
      LinkedIn, and in the README of the repos the site lists. For a personal site
      these are most of the backlinks it will ever have. GitHub done, LinkedIn open.
- [x] **12. Pull and rebuild on the Pi** after the PR is merged and released.

## Built, 2026-11-30, PR #11

Steps 1 to 6 and 8 on `fix/findability`. Verified on the local stack with the branch
backend and the branch nginx config: every new path answers with its own content type,
`/llms.txt` comes gzipped, the json-ld parses. Steps 9 to 12 are Lars's.

## Outside the repo, 2026-12-01

- `http://larstokkie.com/` answers 301 to `https://`. No HSTS header, on purpose.
- The `google-site-verification` TXT record is live. Leave it in DNS, Google re-checks
  it. Sitemap submitted, indexing asked for, Bing imported from Search Console.
- GitHub: website and bio on the profile, homepage field on Portfolio, Logo,
  RGB-led-Lamp and VolumetricDisplay, and a link in each of their READMEs and the
  profile README (Portfolio's through #17 and release #18).
- Still open: LinkedIn, and a credit link on rijschoolkalai.nl if Karim agrees.

## Not doing, with the reason

- **Real paths per project** (`/projects/esread` with its own title and description)
  would let each project be found on its own. It needs the server to fill in the head
  per path, because the SPA cannot, and that is a bigger change than this plan. Worth
  doing if the projects should rank on their own; `llms.txt` covers AI assistants
  meanwhile.
- **Prerendering the page.** The content is in Postgres and changes through the admin,
  so a build time snapshot would go stale. Google renders the javascript anyway.
- **Keywords meta.** Search engines have not read it since 2009.

## Done when

Every path in steps 1, 2 and 6 answers with the right type on the live site, the
json-ld validates, a shared link shows the image, and Search Console shows the
sitemap read.
