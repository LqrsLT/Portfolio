# Security rules

Threat model: a small public portfolio site. No user accounts, no payments, no PII
beyond the owner's own contact info. The interesting risks are SQL injection,
XSS via DB-sourced content, leaked credentials, and a compromised Pi.

## S1. No secrets in code or git

- DB credentials and any future API keys come from environment variables
  (compose `environment:`, or an `.env` file — `.env*` is gitignored).
- The `portfolio` password defaults in `docker-compose.yml` are local-dev values
  for a DB published on `127.0.0.1` only. `deploy/pi.compose.yml` has no defaults:
  every password there is `${VAR:?}`, so the Pi refuses to start without its `.env`.
- If a real secret ever lands in chat or a commit, rotate it.

## S2. Frontend bundle is public

- Everything under `frontend/` ships to the browser. No secrets, ever.
- `VITE_`-prefixed env vars are inlined into the bundle at build time — treat them
  as public configuration, nothing sensitive.

## S3. SQL

- All queries through libpqxx parameterized/prepared statements
  (`exec_params`, `exec_prepared`). Never build SQL by string concatenation or
  interpolation, not even for "safe" values.
- The backend logs in as `portfolio_app`, not the superuser. `db/init-role.sh`
  creates it after `init.sql` and grants exactly what the queries use: `SELECT` on
  the content tables, the writes the admin routes make, and the admin tables.
  A new query that writes somewhere new needs its grant added there. Schema changes
  go through `db/init.sql`, not ad-hoc superuser sessions.

## S4. XSS

- React escapes by default — keep it that way. `dangerouslySetInnerHTML` is
  forbidden unless the content is sanitized and the reviewer signed off.
- DB content (project descriptions etc.) is stored as plain text and rendered as
  text. If rich text is ever wanted, sanitize server-side, not in the browser.

## S5. Inputs from the network

Anything reaching the backend over HTTP is untrusted. Validate before use: check
types and lengths, cap sizes, and return a clean `400` on malformed input instead
of crashing the handler. Error responses stay neutral (see error-handling E6).

## S6. Logging hygiene

- Log status code + path, not request/response bodies.
- Never log credentials or connection strings, not even at debug level.

## S7. Transport and headers

- The public site must be served over HTTPS (TLS terminates at the reverse proxy
  in front of the Pi). Plain HTTP only inside the compose network.
- When the remake touches nginx config: keep the SPA fallback, add the basic
  security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`) and gate CORS to the site's own origin — the API has no
  third-party consumers.

## S8. Supply chain

- No new npm or vcpkg dependencies without explicit approval. Lockfiles
  (`package-lock.json`) are committed — review diffs to them like code.
- Docker images build from official base images (`node`, `nginx`, `ubuntu`,
  `postgres`) with pinned major versions.

## S9. The admin surface

The site is read-only except for `/api/admin/*`. That is the only place it writes,
and it is the only place worth attacking.

- **Nothing behind `/api/admin/` runs without a valid session.** The check happens
  before any work, and a missing or expired session is a plain `401`.
- **Passwords are bcrypt at cost 12, hashed by pgcrypto in the database.** No password
  is ever stored, logged, or compared in the backend. A wrong name and a wrong
  password return the same `401`, so neither can be probed for.
- **Session tokens come from `/dev/urandom`** and only their sha256 digest is stored,
  so a dump of `admin_sessions` cannot be replayed as a login. The cookie is
  `HttpOnly`, `SameSite=Strict` and `Secure`.
- **A second factor on top of the password.** A six digit TOTP code (RFC 6238,
  SHA1, 30 second steps) is checked in the same request, and any wrong part of
  the login is the same `401`. The secret is `ADMIN_TOTP_SECRET` in `.env`, never in
  the database, and pgcrypto computes the code. A missing or malformed secret
  turns login off with a `500`, never back to password only. A code is spent once:
  `admin_users.totp_last_step` only moves forward, in one conditional `UPDATE`.
  A right password with a wrong code is logged at warn level with the source, never
  the code or the secret.
- **Wrong codes are capped per account.** Five wrong codes after a right password in
  an hour (`admin_code_failures`, recorded in its own committed transaction) shut the
  login for that account until the window moves on, even for the right code. The
  answer stays the neutral `401`, so the lock does not tell a caller without the
  password that a password was right.
- **Login is rate limited twice**: in nginx per address, and in the database per
  source over a 15 minute window. The attempt is recorded in its own committed
  transaction, or a failed login would roll its own record back and limit nothing.
- **The forwarded address is only believed from the proxy.** `X-Real-IP` is written by
  the caller, so the source the limit counts comes from the header only when the peer
  is `TRUSTED_PROXY`, and from the peer's own address otherwise. The backend is
  published on loopback so there is no way to reach it without going through nginx.
  On the Pi every request comes from cloudflared, so nginx takes `$remote_addr`
  from `CF-Connecting-IP`, trusted only from the tunnel network's subnet. That is
  safe only while cloudflared is the one way in.
- **The first account comes from `ADMIN_USER` and `ADMIN_PASSWORD`** and only when no
  account exists. Those belong in `.env` on the Pi, never in the compose file.
- Every write validates types, lengths and enums before touching the database, caps
  list sizes, and only accepts `http://` or `https://` link urls so nothing can
  smuggle a `javascript:` url into the page. A tag that is not a real skill is a
  `400`, not a silent drop.
