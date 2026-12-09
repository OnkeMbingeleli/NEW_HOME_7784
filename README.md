# CODETA

CODETA is a web application for coordinating day-to-day operations for a
community transport association. It provides separate workspaces for
administrators, marshals, patrollers, and route offices, with role-checked
server operations backed by Supabase-hosted PostgreSQL.

The application is a server-rendered React application. It is not a static
site: production deployments need a Node.js server, a reachable PostgreSQL
database, and HTTPS.

## What it does

- **Head office:** review live operational activity, manage users and their
  assignments, approve vehicle owners, configure branches, routes, ranks and
  operating settings, and review reports.
- **Marshal:** record vehicle loads, manage driver shifts, verify vehicle
  stickers, follow the route/rank dispatch queue, and report operational
  issues.
- **Patroller:** submit patrol reports and inspection results, attach optional
  evidence, and scan long-distance passenger-paper QR codes.
- **Route office:** record long-distance passenger papers and provide the
  generated QR code for field verification.
- **Vehicle and passenger-paper scanning:** validate scans on the server;
  scanning a code does not itself submit a load or patrol report.
- **Reporting:** view operational activity and owner movement reports, with
  CSV export and browser print support.

Features available to each user depend on the roles and route/rank assignments
granted by an administrator. A scanner-only legacy account can access the
passenger-paper scanner through the Patroller workspace.

## Technology

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Vite, Tailwind CSS, and Radix UI
- Node.js server runtime
- Supabase PostgreSQL, accessed from the server with `pg`
- Optional Cloudflare R2 storage for patrol evidence

Supabase/PostgreSQL is the application's only database implementation.
MySQL and Prisma are not used by the runtime.

## Requirements

- Node.js **22.12 or later**
- npm
- A Supabase project with PostgreSQL access
- Optional: a Cloudflare R2 bucket and credentials if patrol evidence uploads
  are required

## Local setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create a local environment file from the template:

   ```sh
   # Windows PowerShell
   Copy-Item .env.example .env.supabase

   # macOS / Linux
   cp .env.example .env.supabase
   ```

3. In `.env.supabase`, replace the `DATABASE_URL` example with the PostgreSQL
   connection URI shown in **Supabase Dashboard → Connect**. Use the exact
   connection host and port provided by Supabase. If the direct database host
   is unreachable on your network, use the session pooler URI from the
   dashboard.

4. If Node.js cannot verify the database certificate, download the trusted
   database root certificate from **Database Settings → SSL Configuration**,
   save it locally, and set `DB_SSL_CA_FILE` to its path. Certificate
   verification must remain enabled.

5. Apply the database migrations:

   ```sh
   npm run db:migrate
   ```

   Review and back up the target database before the first migration. The
   migration runner applies the ordered SQL files in
   `backend/supabase/migrations` and records completed files in
   `public.codeta_schema_migrations`. The schema uses `codeta_`-prefixed
   tables to avoid collisions with other public tables. The seed migration
   includes timetable data; it is not a substitute for configuring accurate
   operational routes and pickup ranks for a deployment.

6. Create the initial staff account using the secure process in
   [SETUP.md](./SETUP.md). The app does not allow public sign-up.

Environment files are ignored by Git. Keep database and R2 credentials
server-side: do not commit them or expose them through `VITE_` variables. The
application uses `DATABASE_URL` for database access; no Supabase browser API
key is required for this server-side connection.

## Run and build

Start the development server:

```sh
npm run dev
```

Create a production build and serve it:

```sh
npm run build
npm start
```

The server loads `.env.supabase` when present. `npm run preview` is available
for locally previewing a Vite build. Put production deployments behind HTTPS;
browser camera access requires HTTPS or localhost.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create the production build |
| `npm start` | Start the production Node.js server |
| `npm run preview` | Preview a built application locally |
| `npm test` | Run the backend database tests |
| `npm run lint` | Run ESLint |
| `npm run db:migrate` | Apply pending Supabase/PostgreSQL migrations |
| `npm run setup:staff` | Create a staff account from server environment variables |
| `npm run setup:five` | Run the optional initial five-account setup |

The five-account setup requires explicit route and office-location details.
Read [SETUP.md](./SETUP.md) before running account-provisioning commands.

## Authentication and permissions

Application sign-in uses CODETA's custom account tables:
`public.codeta_profiles`, `public.codeta_user_roles`, and
`public.codeta_auth_sessions`. This is separate from Supabase Auth's
`auth.users`, `public.profiles`, and `public.user_roles`. Giving someone a role
in Supabase Auth does not by itself grant a CODETA application role.

Create and manage application accounts through the documented CODETA setup
flow or the authenticated Head office workspace. Never write a placeholder
value into a password hash or grant users roles they do not need.

## Project layout

```text
backend/
  server/                  Production Node.js server entry point
  supabase/
    migrations/            PostgreSQL schema and seed migrations
    db.mjs                 PostgreSQL connection helpers
    migrate-codeta.mjs     Ordered migration runner
    create-staff-user.mjs  Initial staff-account setup
frontend/
  src/
    components/            Shared interface and scanner components
    lib/                   Authentication, database, and server operations
    routes/                Application pages and role workspaces
docs/                      Design and operational notes
SETUP.md                   Detailed database and deployment setup
DOWNLOAD_README.md         Source-package setup and release notes
```

## Deployment notes

- Configure a trusted Supabase PostgreSQL connection and set the required
  server environment before starting the application.
- Configure all branches, operational routes, pickup ranks, user roles and
  assignments with verified deployment data. Do not rely on sample timetable
  rows as operational assignments.
- Configure R2 credentials only when evidence uploads are enabled.
- Use HTTPS, restrict access to server secrets, and back up the database before
  schema changes.
- Test sign-in, permissions, route/rank assignments, dispatch transactions,
  QR scanning, and any configured evidence uploads in the target environment.

See [SETUP.md](./SETUP.md) for database connection details, migration behavior,
account provisioning, driver shifts, route dispatch, and R2 configuration.
