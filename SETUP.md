# CODETA setup

CODETA currently uses a Node.js server, its own MySQL database (`codeta_db`),
and Cloudflare R2 for patrol evidence. The MySQL Workbench connection name
(`newhome`) identifies the server connection; it is not the application
database. CODETA must not use or alter the separate `futurepath` database.

## Supabase PostgreSQL schema

`backend/supabase/migrations/20261202000000_codeta_mysql_schema.sql` is the
PostgreSQL schema equivalent of the MySQL migrations `001`–`004`. It creates
the corresponding `public.codeta_*` tables, indexes, constraints, timestamp
triggers, and baseline branch/rank/settings records. The `codeta_` prefix
keeps these tables separate from the existing unprefixed Supabase schema.
Row-level security is enabled, and direct `anon`/`authenticated` access is
revoked; only server-side `service_role` access is granted.

To create the tables in Supabase, open the SQL Editor for the intended project,
review and run that migration file. This creates the schema only: it does not
copy existing MySQL records. Back up the project before applying schema
changes.

This migration does not switch the running application to Supabase. The
application server and its `db:migrate` command still use MySQL and
`.env.mysql`; the Supabase publishable key is not a database password. Do not
put a Supabase secret/service-role key or database password in browser
variables or commit them. A separate backend change is required before the
application can use these PostgreSQL tables.

## Requirements

- Node.js 22.12+ (or 20.19+)
- MySQL 8+
- Cloudflare R2 credentials for patrol evidence uploads

## Configure MySQL

Create an ignored local `.env.mysql` file in the project root:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=codeta_db
DB_USERNAME=codeta_app
DB_PASSWORD=replace_with_a_private_password
```

Use a dedicated MySQL account with privileges scoped to `codeta_db` (including
table creation and alteration for migrations). Do not grant global database
creation privileges or use the MySQL `root` account in a deployed application.
`.env.mysql` is gitignored.

Create the `codeta_db` schema first by opening and executing
`backend/mysql/000_create_database.sql` in MySQL Workbench using an
administrator connection.

Then grant the application account access to that schema only and configure
`.env.mysql`. The migration runner connects directly to `codeta_db` and does
not require global database-creation privileges. Never point CODETA's
`.env.mysql` at `futurepath`.

## Install and migrate

```sh
npm install
npm run db:migrate
```

`npm run db:migrate` applies table migrations `001`–`004` in `backend/mysql`.
It expects `codeta_db` to exist and uses only that schema. To use Workbench,
execute `000_create_database.sql` as an administrator, then open and run
`001_codeta_schema.sql`, `002_route_services_seed.sql`,
`003_driver_shifts.sql`, and `004_transport_operations.sql` in order. Each
script explicitly selects `codeta_db`; none targets `futurepath`. The
migrations create `codeta_` tables and seed the baseline branch, ranks,
settings, and supplied pickup/drop-off timetable data in
`codeta_route_services`. These timetable services are separate from operational
routes in `codeta_routes`; timetable numbers are not used to invent operational
route codes.

The `codeta_db_codeta_*.sql` files are table exports, not migration scripts.
Some contain database records and use `DROP TABLE`; do not run them to install
or update CODETA. Keep them private and back them up separately.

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

`npm start` loads `.env.mysql` in the Node runtime. Never expose database or R2
credentials through `VITE_` variables.
