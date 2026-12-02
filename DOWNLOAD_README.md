# Kuwait Branch — source download

This is a source-code delivery, not an already-hosted or preconfigured database.
The current implementation is React + TanStack Start on Node.js, backed by
MySQL 8 and optional Cloudflare R2 evidence storage. It preserves the imported
project's stack rather than silently replacing it with Flask/PostgreSQL.

## Start locally

1. Install Node.js 22.12+ and MySQL 8. Python 3 is only needed to rebuild the ZIP.
2. In MySQL Workbench, open and execute
   `backend/mysql/000_create_database.sql` with an administrator connection.
   Grant the application account access to this schema only. Copy
   `.env.example` to the ignored `.env.mysql` file, fill in that account's
   credentials, and configure MySQL to use UTC. Never use `futurepath`.
   Cloudflare R2 values are needed for evidence photos, not basic load logging.
3. Run `npm ci`, then `npm run db:migrate`. Alternatively, in Workbench open and
   execute `backend/mysql/001_codeta_schema.sql` through
   `backend/mysql/004_transport_operations.sql` in numeric order.
4. Use the five-login command below, explicitly selecting an existing route or
   providing a real route name/code for first-time setup. Alternatively create
   just the initial administrator with `npm run setup:staff` in `SETUP.md`.
   The timetable seed is **not** an operational-route seed.
5. In Head office → Operations settings, add any remaining operational routes.
   Ranks A–F and Kuwait Branch are seeded by the migration.
6. Run `npm run dev`; for production run `npm run build`, then `npm start`.
   Publish behind HTTPS. The app requires a Node server, not static-file hosting.

## Five role-specific logins

The command creates **five total logins**, one per operational role:

| Workspace                 | Identifier when using the default test domain |
| ------------------------- | --------------------------------------------- |
| Head office / Super Admin | `superadmin@kuwait.codeta.test`               |
| Head office / Management  | `management@kuwait.codeta.test`               |
| Marshal                   | `marshal@kuwait.codeta.test`                  |
| Patroller                 | `patroller@kuwait.codeta.test`                |
| Route office              | The new office's name + generated shared code |

The `.test` addresses are test identifiers, not deliverable mailboxes. Pass
`--email-domain your-owned-domain` to choose a domain you control. The command
does not set up email delivery or verify email ownership.

Supply an **existing Kuwait operational route UUID** and real office coordinates:

```sh
npm run setup:five -- \
  --route-id YOUR_OPERATIONAL_ROUTE_UUID \
  --lat YOUR_REAL_OFFICE_LATITUDE \
  --lng YOUR_REAL_OFFICE_LONGITUDE
```

For a fresh branch without operational routes, replace `--route-id ...` with
`--route-name "YOUR REAL ROUTE NAME" --route-code "YOUR-ROUTE-CODE"`. That route is
created inside the same setup transaction. Its name/code are never inferred
from a timetable number. Real office coordinates are still required.

The private output `.codeta-private/initial-logins.json` contains unique random
passwords and the office access code. It is created with owner-only permissions,
is Git-ignored and is excluded from ZIP exports. Passwords are never printed or
embedded in browser code. Share the details securely with the intended users.

Setup is transactional: duplicate users, an existing office on the selected
route, an existing private output file or the two-administrator limit abort the
operation. Existing passwords and office codes are never reset. The marshal is
assigned to the chosen route at Rank A; change assignments through Team & roles.
If you created a different bootstrap administrator first, this command may create
the second allowed administrator, but it never bypasses the two-person limit.
Legacy Master Key accounts count towards that limit.

**These accounts were not activated in the Make environment.** The last
database connection attempt returned `ECONNREFUSED`. Running a setup command
successfully against your configured MySQL server is what activates the logins.
Do not mistake the identifiers above for already-working accounts.

## QR scanning and stickers

- Approve a registered owner in Head office → Owners and open a vehicle sticker.
- The sticker contains plate, owner identifier, route, capacity, branch and a
  per-vehicle token. No owner ID number, password or private contact details
  should be printed in a QR.
- Marshal and Patroller have **Scan vehicle QR** controls with rear-camera and
  image-upload options. Camera permission is requested only after pressing
  Start camera. Camera use requires HTTPS or localhost and a browser permission.
- A scan is verified server-side against the registered vehicle, its token,
  active status and owner approval before filling in the plate.
- A scan never automatically submits a load or patrol report.
- Denied permissions, invalid QR codes, unsupported images and unavailable
  connectivity show errors. Manual number-plate entry remains available.
- Actual phone-camera hardware and R2 uploads could not be end-to-end verified
  in this environment. Test them on the intended phones over HTTPS.

## Functional controls delivered

- Shared role-based sign-in and per-role workspaces.
- Owner/vehicle registration, owner approval and printable vehicle QR stickers.
- Route/rank assignment checking on the server before load capture.
- Configurable daily cap, validated in a server transaction, using SAST day bounds.
- Two-person full-control administrator limit, counting legacy Master Key roles.
- Operations settings for the load cap, inspection availability, routes and ranks.
- Patrol notes, inspection results, optional evidence photos and staff review.
- Driver roster and marshal-managed vehicle shifts. Load records require a
  driver-card and vehicle-sticker verification, enforce route/rank FIFO queues,
  and retain driver attribution. Inactive driver card numbers are archived
  after 60 days; setup details are in `SETUP.md`.
- Head office account creation for marshal, patroller, route-office and scanner
  workspaces.
- Long-distance passenger-paper recording and scanner checks, including a
  non-association vehicle flag.
- Office map, movement signals and head-office charts sourced from existing data.
- Monthly **owner movement** reports: loads per vehicle, rank/route breakdowns,
  patrol issues, CSV export and browser Print / Save as PDF.
- The existing separate monthly owner-registration report remains available.

## Important remaining work / release gates

- Connect MySQL and verify real sign-ins, permissions and database transactions.
- Configure R2 and verify upload, cleanup, signed evidence viewing and permissions.
- Test all screens with real branch data, two concurrent marshals and two admins.
- Scheduled email, automatic monthly PDF delivery, managed backups, production
  monitoring, offline capture and APK delivery are not included.
- Monthly movement reports use the current ownership register; historical
  ownership transfers require a separate ownership-history model.
- Dependency installation reports critical advisories; review before production.
- Unused legacy chat files reference a missing Supabase integration and prevent
  a clean whole-repository typecheck. They are not connected to any app route.
- The supplied timetable text has truncated tuples. Existing valid migration
  data is preserved; incomplete entries are not guessed or promoted into routes.

## Checks and packaging

```sh
npm test
npm run package:zip
npm run build
```

The source ZIP is written to `public/downloads/kuwait-operations.zip` and linked
from the sign-in page. Run the packaging command before a production build if
you want the download included in that build. Packaging also updates the
download in an already-built `dist/client` directory. Remove the public source download in a production-only
deployment if the source should no longer be publicly downloadable.
