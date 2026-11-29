# admin-2fa - a code from a phone on top of the password

## Why

Lars, 2026-11-22: "could we add 2fa".

`/api/admin/*` is the only part of the site that writes, and once the site is on the
Pi its login page is public. bcrypt and the two rate limits already make guessing the
password hopeless. They do nothing against someone who already has it, because it
was reused, phished or read off a screen. A second factor fixes that.

## Approach

- **TOTP (RFC 6238)**: six digits, 30 second steps, HMAC-SHA1. Every authenticator
  app supports it.
- **The secret is `ADMIN_TOTP_SECRET` in `.env`**, base32, delivered the same way as
  `ADMIN_PASSWORD`. It never goes into the database, so a dump of the database
  is not enough to make codes.
- **pgcrypto computes the code**: `hmac(int8send(step), secret, 'sha1')` plus the
  RFC 4226 truncation, in one query. On 2026-11-22 this was checked against the
  RFC 6238 vectors in the local database: step 1 gave 287082 and step 37037036 gave
  081804, both correct. That means no new dependency and no SHA1 written by hand in
  C++. The backend only decodes base32 to bytes, sends them as hex
  (`decode($1, 'hex')`), and validates the input.
- **One form, one request.** The login body gets a `code` field. Name, password and
  code are checked together, and any wrong one gives the same `401`. A two-step
  form would tell a guesser that the password was right.
- **The code is checked on every attempt.** The secret belongs to the site, not to an
  account, so a code can be checked even when the name is unknown. Then the response
  time never shows that the password was right and only the code was wrong.
- **The current step and one either side are accepted**, because the Pi's clock can
  drift. The step comes from the database's `now()`, the same clock everything
  else in auth uses.
- **A used code is spent.** `admin_users.totp_last_step` holds the last step that
  was accepted. A login only succeeds if its step is newer, and that check is one
  conditional `UPDATE ... WHERE totp_last_step IS NULL OR totp_last_step < $1`, so
  two requests racing with the same code cannot both get in.
- **Fail closed.** If the secret is missing or malformed (not base32, or under 16
  bytes after decoding), admin login is off: a log line at start, a log line
  on each attempt, and a neutral `500`. The Pi can never quietly run without 2FA.
- **The rate limits stay as they are.** Each attempt still counts once, whether it
  fails on the password or on the code.
- **Setup happens in the shell, not on a screen.** Run
  `head -c 20 /dev/urandom | base32` to make the secret, then
  `qrencode -t ansiutf8 'otpauth://totp/Portfolio:lars?secret=...&issuer=Portfolio'`
  and scan it with the phone. If the phone is lost, put a new secret in `.env` and
  restart.

## Steps

- [ ] **0. Ask Lars the open questions below**, then branch `feat/admin-2fa` off
      `development`. Lars, 2026-11-22: "ask the questions when we actually fix it".
- [ ] **1. Schema.** Add `totp_last_step BIGINT` to `admin_users` in `db/init.sql`,
      plus an `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` so an existing database picks
      it up. Apply it to the local database by hand (the Pi starts fresh).
- [ ] **2. `backend/src/admin/totp.hpp/.cpp`.** Decode base32 (ignore case, spaces and
      `=` padding) into `std::expected<bytes, ...>`, plus a function that runs the
      code query over the steps `now-1 .. now+1` and returns the step that matched,
      or none. Compare codes as integers, so a leading zero like `081804` still matches.
- [ ] **3. Wire it into `ADMIN::log_in`.** It takes the code. The route answers `400`
      unless `code` is a string of exactly six ASCII digits. The step is only spent
      once the password and code are both right. Add a new `AUTH_ERRORS::NOT_CONFIGURED`
      that maps to a `500` with a server-side log line. `main.cpp` logs at start when
      the secret is missing or bad.
- [ ] **4. Env plumbing.** Pass the secret through in `docker-compose.yml`. Add it to
      `.env.example` with the two commands above. Put a dev-only secret in the local `.env`.
- [ ] **5. Frontend.** Add a `code` field to `LogIn` in `windows/Admin.tsx`
      (`inputMode="numeric"`, `autoComplete="one-time-code"`, `pattern="[0-9]{6}"`,
      a real label) and change `adminLogIn(name, password, code)` in `api/client.ts`.
      `npm run build`, `npm run lint` and the tests all pass.
- [ ] **6. Verify against the running stack** with curl and `oathtool --totp -b`:
      right code gives `200` and a cookie. The same code a second time gives `401`.
      A wrong code gives `401`. A missing or 5-digit code gives `400`. A code from two
      steps ago gives `401`. An unset secret gives `500` and the log line. The 11th
      attempt in 15 minutes gives `429`. Then log in once in the browser.
- [ ] **7. Docs.** Add the second factor to S9 in `.claude/rules/security.md`, add the
      env var to `.claude/docs/architecture.md`, and add two lines to the release
      plan: set `ADMIN_TOTP_SECRET` in the Pi's `.env`, and check that the Pi keeps
      time with NTP.
- [ ] **8. Review and PR.** Run the code-reviewer agent over the diff, commit each
      unit, then open a PR into `development` once the branch is pushed.

## Decisions

- **TOTP over passkeys / WebAuthn.** Passkeys resist phishing and TOTP does not, but
  checking them takes CBOR parsing and ECDSA verification in C++, which means a
  new library. That is too much for a site with one admin.
- **TOTP over email or SMS codes.** Those need mail delivery or a paid gateway, and
  they are weaker.
- **Secret in env, not in the database.** It matches how the password arrives,
  changing it is an edit and a restart, and a stolen database dump is not enough to
  make codes. The cost is one secret for the whole site instead of one per account,
  which is fine with one account.
- **No recovery codes.** Lars has a shell on the Pi, and that is the recovery path.
- **Turning it on keeps existing sessions.** The Pi starts with no sessions, so
  nothing needs clearing there. Locally, `DELETE FROM admin_sessions` if wanted.

## Open questions

Held until the work starts (step 0). Each has a recommendation, not an answer.

- **Before or after the Pi release?** Recommend before: the login is public from
  day one, and this only touches admin auth and the login form.
- **Is fail closed right?** It means local dev needs a secret in `.env` as well.
  Recommend yes, otherwise a typo in the Pi's `.env` turns 2FA off without anyone
  noticing.
- **Log a right password with a wrong code?** That combination means the password
  is out. A warn-level line with the source, never the code or secret, tells Lars
  without telling the caller anything. Recommend yes.
- **Cap wrong codes across all addresses?** The per-address limit does not stop
  someone who has the password and many addresses: each guess is about a 1 in 333k
  shot (3 valid codes out of a million). A cap of around 20 wrong codes an hour
  after a right password, for the account, closes that. Only someone who already
  has the password can trigger it, so it is not a lockout anyone else can use.
  Recommend yes.

## Answers (Lars, 2026-11-29)

- **Before the Pi release.**
- **Fail closed:** yes.
- **Log a right password with a wrong code:** yes, warn level, source only.
- **Cap wrong codes for the account:** yes, but 5 wrong codes after a right password
  (not 20), over the hour window.
