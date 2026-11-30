# Deploying to the Pi

`pi.compose.yml` is the stack the Pi runs. It is the repo's `docker-compose.yml`
with the Pi's hardening on top: no published ports, internal app and db networks,
`no-new-privileges` on every container, and a read-only backend. The cloudflared
service is not in here. It stays in the Pi's own `docker-compose.override.yml`
next to its token, which is excluded from git via `.git/info/exclude`.

## Networks

| network             | compose key  | holds                        | internal |
|---------------------|--------------|------------------------------|----------|
| `shared_tunnel_net` | `tunnel_net` | cloudflared, frontend        | external |
| `internal_app_net`  | `app_net`    | frontend, backend            | yes      |
| `internal_db_net`   | `db_net`     | backend, db                  | yes      |

The tunnel's public hostname must target `http://website-frontend:3305`.

`frontend/nginx.conf` trusts `CF-Connecting-IP` from `172.19.0.0/16`, the subnet of
`shared_tunnel_net` on the Pi. If that network is ever recreated with another
subnet, change the `set_real_ip_from` line too, or every visitor shares one login
limit again.

## .env on the Pi

Next to `docker-compose.yml` in the clone. Every value is required, the stack
refuses to start with one missing.

```
POSTGRES_PASSWORD=   # db superuser, only for psql and init
DB_PASS=             # the backend's own role, portfolio_app
ADMIN_USER=          # first admin account, made while none exists
ADMIN_PASSWORD=
ADMIN_TOTP_SECRET=   # base32, the authenticator app's secret
TUNNEL_TOKEN=        # read by the override, not by pi.compose.yml
```

Use letters and digits for `DB_PASS` (`openssl rand -hex 24`), the backend puts it
in a libpq connection string unquoted.

`ADMIN_TOTP_SECRET` is the second factor on the admin login. Make it on the Pi and
scan it with the phone, it never needs to leave the Pi otherwise:

```bash
head -c 20 /dev/urandom | base32
qrencode -t ansiutf8 'otpauth://totp/Portfolio:lars?secret=SECRET&issuer=Portfolio'
```

Codes are checked against the database's clock, so the Pi has to keep time.
`timedatectl` should say `System clock synchronized: yes`. Each code is good for
30 seconds either side, a clock further off than that turns every code away.

A code works once. Signing in again within the same 30 seconds is refused and
logged as a wrong code, so wait for the next one. Five wrong codes after the right
password shut the login for up to an hour, with the same `401` as any other failure.

## Command

From the root of the clone:

```bash
docker compose --env-file .env -f deploy/pi.compose.yml -f docker-compose.override.yml up -d --build
```

`--env-file` is needed. Compose looks for `.env` next to the first `-f` file, which
is `deploy/`, so without it nothing is read and the start stops on the first
missing variable. Relative paths in the override resolve against `deploy/` too.

The override must name the network by the key used here, `tunnel_net`. Check it
does not also redefine the old site's services under other names.

## Volume

The database lives in `website_pgdata`. The old site's `portfolio_pgdata` is not
reused: `db/init.sql` and `db/init-role.sh` only run on an empty volume, so the old
one would come up with the old schema and no `portfolio_app` role.

First deploy:

1. `docker compose down` the old site (no `-v`), so its containers and networks
   free the names this file uses. `portfolio_pgdata` stays as a fallback.
2. Run the command above. The db starts empty, seeds from `init.sql`, makes the
   role, and the backend creates the admin account.
3. Once the new site is confirmed working, `docker volume rm portfolio_pgdata`.

The role and its password are only set when the volume is created. To change
`DB_PASS` later, update `.env`, run the `up` command above so the containers pick
it up, then run the role script again. It is safe to repeat:

```bash
docker compose --env-file .env -f deploy/pi.compose.yml exec portfolio-db \
    sh /docker-entrypoint-initdb.d/02-role.sh
```
