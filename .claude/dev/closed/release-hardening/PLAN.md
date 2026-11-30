# release-hardening

## Why

Code review on 2026-11-22. The code itself is in good shape. These are the problems in
how it is deployed, and they need fixing before the remake replaces the old site on the
Pi. Branch: `fix/release-hardening`.

The Pi facts below come from `proposed/site-over-ssh/EXPOSURE.md`, read off `kut-pi` on
2026-08-02. They have not been checked since. Step 1 checks them again.

## What is wrong

- **The admin login limit is shared by every visitor.** Cloudflare Tunnel sits in
  front of the Pi, so the address nginx sees is always cloudflared's. `nginx.conf` passes
  that address on as `X-Real-IP`, so the nginx limit and the backend's per-source counter
  both put every visitor in one bucket. Ten wrong passwords from anyone in 15 minutes
  lock Lars out of the admin window.
- **The repo's compose is not what the Pi runs.** The Pi has its own hardened compose
  (`~/Projects/Docker/docker-compose.yml`: no published ports, a `db_net` only the
  backend can reach, `read_only`, `no-new-privileges`, db password from the
  environment). That file was written for the old site. The remake added `TRUSTED_PROXY`
  and `ADMIN_*` and changed the services, and none of that is in the Pi file yet.
- **Dev Postgres listens on every interface** with password `portfolio` and superuser
  rights (`docker-compose.yml:14`). This is not on the Pi. It is on the dev machine,
  where Docker's port publishing skips the firewall, so anyone on the same network can
  log into the database.
- **`/api/host` publishes the exact kernel release** (`host.cpp:110`), which tells an
  attacker which known exploits to try on the Pi.
- **The frontend image uses `npm install`** (`frontend/Dockerfile:5`), so the Pi build
  ignores the lockfile. It uses Node 20 while CI uses 22.
- **The backend container runs as root.**

## Approach

- **Real client address from Cloudflare.** In `nginx.conf`: `set_real_ip_from` the
  tunnel network, `real_ip_header CF-Connecting-IP`. `$remote_addr` then becomes the
  visitor, so the nginx limit zone and the `X-Real-IP` it forwards are per visitor with
  no backend change. The official `nginx:1.27-alpine` image has the realip module
  (checked with `nginx -V`). Trusting that header is only safe because nothing but
  cloudflared can reach nginx on the Pi. Write that next to the directive.
- **The production compose lives in the repo**, as `deploy/pi.compose.yml` (name open).
  It copies the Pi's current hardening and adds the remake's env. The Pi's top-level
  compose `include:`s it in place of the old website file. A change like
  `TRUSTED_PROXY` then gets reviewed with the code that needs it, instead of drifting
  on the Pi. The tunnel token and every password stay in `.env` on the Pi, and the file
  refers to them with `${VAR:?}` so a missing one stops the start instead of falling
  back to a default.
- **Dev compose:** bind 5432 to `127.0.0.1`. The backend's local build and the `/db`
  command both still work, since `/db` goes through `docker compose exec`. Take
  `POSTGRES_PASSWORD` and `DB_PASS` from one `${DB_PASS:-portfolio}` so the dev default
  keeps working, and list it in `.env.example`.
- **Kernel:** only send `major.minor` (`7.2`), so the terminal's `host` command still
  has something to show.
- **Images:** `npm ci` and `node:22-alpine` in the frontend Dockerfile. A non-root
  `USER` in the backend runtime stage.

## Steps

- [x] **1. Re-read the Pi's compose and the tunnel config.** Done 2026-11-29, see
      "Step 1 findings" below. Tunnel network `shared_tunnel_net`, 172.19.0.0/16,
      cloudflared service `tunnel` in the Pi's local override.
- [x] **2. nginx real IP** from `CF-Connecting-IP`, trusted from 172.19.0.0/16 only.
      A request without the header, or from any other peer, keeps its own address,
      checked in a throwaway stack.
- [x] **3. `deploy/pi.compose.yml`** with the Pi's hardening plus `TRUSTED_PROXY`
      and `ADMIN_USER`/`ADMIN_PASSWORD`. `TRUSTED_PROXY` is a name the backend
      resolves with getaddrinfo and compares to the peer ip, so it is the service
      name `portfolio-frontend`, which resolves to its address on `internal_app_net`.
      Container names `website-frontend`/`website-backend`, frontend reached as
      `website-frontend:3305` (the port from PR #18). New volume `website_pgdata`.
      cloudflared stays in the Pi's override. Command and first-deploy steps in
      `deploy/README.md`. Needs `--env-file .env`, compose reads `.env` from the
      first `-f` file's folder otherwise.
- [x] **3b. Least-privilege role.** `db/init-role.sh`, mounted as `02-role.sh` after
      `01-init.sql`, makes `portfolio_app` with the password from `DB_PASS` and grants
      only what the queries use. Safe to rerun by hand on an existing volume.
      Checked in a throwaway stack: public reads, admin login, save, upsert, delete
      and logout all work as the role; `DROP TABLE` and `UPDATE admin_users` are
      refused.
- [x] **4. Dev compose:** 5432 on `127.0.0.1`, `POSTGRES_PASSWORD` and `DB_PASS` from
      env with `portfolio` defaults, `.env.example` updated. A dev volume from before
      this has no `portfolio_app` role: run the role script by hand or `/db reset`.
- [x] **5. Kernel trimmed** to major.minor in `host.cpp`. The terminal tests only
      used it as fixture data, changed to `6.18` to match the new shape.
- [x] **6. Dockerfiles:** `npm ci`, Node 22, backend runs as `appuser`. `python3` was
      already in the backend build deps on `development` (b7145e7), so the Pi's
      local patch is no longer needed.
- [ ] **7. Verify:** done so far: frontend `npm ci`, build, lint, typecheck and tests
      green, `docker compose build` green, both compose files pass `config`,
      `/api/host` returns `7.2` on this machine. `docker compose config` shows 5432
      on 127.0.0.1; `ss -ltn` not checked because the running dev stack was left
      alone. Still to do after the deploy: ten wrong logins from a phone on mobile
      data must not lock the laptop out.
- [ ] **8. Deploy to the Pi** with `deploy/README.md`, after PR #18 (port 3305) and
      this branch are merged.

## Decisions

- Chose `CF-Connecting-IP` over `X-Forwarded-For`. Cloudflare's edge sets it to one
  address, so there is no chain to walk and no way for the visitor to add entries.
- The backend's `TRUSTED_PROXY` check stays as it is. Once nginx rewrites
  `$remote_addr`, the header it forwards is already the visitor.

## Open questions

Asked on 2026-11-22. Lars wants to tackle them when this plan starts.

- **Where does the production compose live?** `deploy/pi.compose.yml` in the repo is
  the recommendation. The alternative is to keep editing the file on the Pi by hand.
  Answers step 3.
- **Who reads the Pi for step 1?** Claude over Tailscale needs Lars to allow ssh to
  `kut-pi`, which the auto-mode check blocked on 2026-11-22. Otherwise Lars pastes
  the compose file and the tunnel config.
- A least-privilege DB role for the backend instead of the superuser. It needs an init
  script that reads the password from env, since `init.sql` cannot hold one. Worth
  doing but not a release blocker once the database is unreachable from outside.
- The Pi's existing database volume belongs to the old site. `init.sql` only runs on a
  fresh volume, so the remake needs a new one. Tracked in `release/` step 6.

## Answers (Lars, 2026-11-29)

- **Production compose:** `deploy/pi.compose.yml` in the repo.
- **Pi access:** Claude may read and change things on `kut-pi` over ssh, asking
  before each change.
- **Least-privilege DB role:** do it in this plan.

## Step 1 findings (read off `kut-pi`, 2026-11-29)

- The EXPOSURE.md table is stale. `~/Projects/Docker` is gone. The live site is the
  old one, run from a clone at `~/Projects/Zelf/Portfolio` on `main` (`e6e52e2`), with
  `docker-compose.yml` plus a local `docker-compose.override.yml` (excluded via
  `.git/info/exclude`) that adds the cloudflared service `tunnel` on `tunnel_net`.
- Networks: `shared_tunnel_net` (external, 172.19.0.0/16) holds `tunnel` and
  `website-frontend`. `internal_app_net` (internal, 172.21.0.0/16) holds frontend and
  backend. `internal_db_net` (internal) holds backend and db. Nothing publishes a port.
- Hardening in the Pi's compose: `no-new-privileges` on all three, backend
  `read_only` with a `/tmp` tmpfs, db password from `${POSTGRES_PASSWORD}`.
  The old backend image already runs as `appuser`.
- `.env` holds `POSTGRES_PASSWORD` and `TUNNEL_TOKEN`.
- The Pi's clone has one uncommitted change: `python3` added to the build deps in
  `backend/Dockerfile`. Check whether the remake's Dockerfile needs it on arm64.
- The db volume is `portfolio_pgdata` and belongs to the old site.
- Kernel on the Pi: `6.18.65-2-rpi`.
