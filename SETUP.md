# CODETA setup

CODETA's server is wired to use PostgreSQL on the Supabase project
`mbbiewnjsjwxknskbltz`. The PostgreSQL driver and runtime adapter are installed;
the application, staff provisioning scripts, and migration command use
`DATABASE_URL`. The converted schema and seed data live in
`backend/supabase/migrations`. Supabase/PostgreSQL is the only database
implementation used by the app runtime.
The live database is not migrated until you configure `.env.supabase` and run
the migration command below.

## Configure Supabase

1. Copy `.env.example` to an ignored local `.env.supabase`.
2. Set `DATABASE_URL` to the PostgreSQL connection URI from Supabase Dashboard
   → **Connect**. Use the actual database password locally; do not put it in
   chat or commit it. The direct host may require IPv6; use the Supabase session
   pooler URI if your network cannot reach it.
   Copy the exact shared session-pooler host and port from **Connect**; do not
   construct the pooler address from the project region. If Node.js reports a
   certificate verification error, download the database root certificate from
   **Database Settings → SSL Configuration**, save it locally as
   `supabase-ca.crt`, and set `DB_SSL_CA_FILE` to that file's path.
   Certificate verification remains enabled; do not disable it to work around
   certificate errors.
3. Keep the database URI server-only. Do not use the publishable key or expose
   a secret key as a browser variable.
4. Configure the `R2_*` variables in `.env.supabase` for patrol evidence
   storage, if needed.

`.env.supabase` is gitignored. If a Supabase secret key was previously shared,
rotate it in the Supabase dashboard. The application uses the database URI,
not that API key.

## Install and migrate

```sh
npm install
npm run db:migrate
```

The migration runner applies the ordered SQL migration files in
`backend/supabase/migrations` and tracks completed files in
`public.codeta_schema_migrations`. Migrations are transactional and can safely
be re-run. Review and back up the target Supabase database before the first
run. The first schema migration creates the PostgreSQL `public.codeta_*`
tables, indexes, constraints, timestamps, and baseline records. The following
migration seeds the supplied route timetable.

The `codeta_` prefix avoids collisions with existing unprefixed Supabase
tables. Row-level security is enabled and direct API roles are restricted;
the app uses a server-side PostgreSQL connection. Use only a trusted server
environment for the database URI.

## Run the application

```sh
npm run dev
npm run build
npm start
```

These commands load `.env.supabase`. Node.js 22.12+ (or 20.19+) is required.
`npm run setup:staff` provisions one staff account using the
`CODETA_USER_EMAIL`, `CODETA_USER_PASSWORD`, `CODETA_USER_NAME`, and
`CODETA_USER_ROLE` environment variables. `npm run setup:five` provisions the
initial staff set and route office; use it only after migrations and provide
its required route and office coordinates.

## Driver roster and shifts

Administrators add non-login drivers under **Head office → Team & roles** using
a branch-issued driver code, name, driver-card/ID number and optional phone
number. The ID number is available only to the server-side shift verification
and is not returned by the normal driver-list API. The server checks driver
activity at least hourly while authenticated operations are in use. After 60
days without a shift or load, it archives the ID number and marks the driver
inactive. An administrator must enter a current card number to reactivate an
archived driver.

At the dispatch desk, a marshal scans the driver's card and the vehicle's
CODETA sticker before starting a shift. The server verifies both against active
roster records; unregistered drivers and vehicles cannot be used for loads.
Only one open shift may use a driver or vehicle at a time.

Each route/rank has a daily first-in, first-out dispatch queue. Scan the
registered vehicle sticker to register it at the back. Mark a vehicle as away
when it leaves the line; each later pickup increments its overtake count. After
three pickups, the away entry is removed, so it must register again at the
back. The server enforces queue order in the same transaction that records the
load. Existing load history is preserved, but pre-migration loads have no
driver attribution.

Head office administrators can create individual Marshal, Patroller, Route
office and Scanner accounts in **Team & roles**. Route-office accounts can
record long-distance passenger papers. Paper scans show whether the vehicle is
an approved CODETA vehicle and whether a paper is recorded; non-association
vehicles are explicitly flagged. Each recorded paper has its own QR for
patrollers to scan. Existing route-office access-code sign-in is still
available.

## Create the first staff account

Set these variables in the local shell, then run `npm run setup:staff`:

```text
CODETA_USER_EMAIL
CODETA_USER_PASSWORD  (12 or more characters)
CODETA_USER_NAME
CODETA_USER_ROLE      (master_key, super_admin, management, marshal, patroller, route_office, scanner)
```

The script stores a salted scrypt password hash and never prints the password.
Public sign-up is not enabled. Field accounts are created by an authenticated
Head office administrator in the Team & roles workspace.

## R2 evidence storage

Configure these server-only variables for patrol evidence:

```dotenv
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=...
```

## Run and build

```sh
npm run dev
npm run build
npm start
```

`npm start` loads `.env.supabase` in the Node runtime. Never expose database or
R2 credentials through `VITE_` variables.
