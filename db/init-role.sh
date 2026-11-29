#!/bin/sh
# Creates the role the backend logs in as, after init.sql has made the tables.
# init.sql cannot hold a password, so this reads it from APP_DB_PASS.
#
# The postgres image only runs this on an empty volume. It is safe to run again by
# hand against an existing one, it creates the role if missing and resets the
# password and grants:
#   docker compose exec portfolio-db sh /docker-entrypoint-initdb.d/02-role.sh
set -eu

: "${APP_DB_USER:?APP_DB_USER is not set}"
: "${APP_DB_PASS:?APP_DB_PASS is not set}"

# psql quotes :"name" and :'value' itself, so the password never touches the shell
# or the sql text unescaped
psql -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    -v app_user="$APP_DB_USER" \
    -v app_pass="$APP_DB_PASS" \
    -v db_name="$POSTGRES_DB" <<'EOSQL'
SELECT format('CREATE ROLE %I', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user')
\gexec

ALTER ROLE :"app_user" WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_pass';

GRANT CONNECT ON DATABASE :"db_name" TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"app_user";

-- the public site only reads
GRANT SELECT ON about, skills, projects, project_skills, project_links, project_bullets,
    resume_contact, resume_languages, resume_profile, resume_education, resume_references
    TO :"app_user";

-- the admin window saves and deletes projects and replaces their lists
GRANT INSERT, UPDATE, DELETE ON projects TO :"app_user";
GRANT INSERT, DELETE ON project_skills, project_links, project_bullets TO :"app_user";
GRANT USAGE ON SEQUENCE projects_id_seq, project_links_id_seq, project_bullets_id_seq
    TO :"app_user";

-- login, sessions and the attempt counters. Accounts are only ever created, the
-- first one from ADMIN_USER on start. The one column a login writes is the step of
-- the code it spent.
GRANT SELECT, INSERT ON admin_users TO :"app_user";
GRANT UPDATE (totp_last_step) ON admin_users TO :"app_user";
GRANT SELECT, INSERT, DELETE ON admin_sessions, admin_login_attempts, admin_code_failures
    TO :"app_user";
GRANT USAGE ON SEQUENCE admin_users_id_seq, admin_sessions_id_seq, admin_login_attempts_id_seq,
    admin_code_failures_id_seq TO :"app_user";
EOSQL
