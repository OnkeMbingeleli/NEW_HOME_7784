# Kuwait Branch Taxi Operations System — implementation brief

## Purpose and scope

Begin with CODETA, Kuwait Branch, ranks A–F and the branch's verified
operational routes. Replace informal marshal records with traceable load events,
fair-load controls, owner reporting and office visibility. A responsive web
system comes before a dedicated mobile APK.

## Roles

- **Marshal:** assigned-route and pickup-rank load capture, number plate or QR,
  optional notes and the daily fairness limit.
- **Patroller:** vehicle lookup, roadworthiness and behaviour reports, evidence
  photos and QR scanning. Active-driver identification needs a future driver
  and shift model.
- **Route Office:** office name/code access to route movement, with a maximum
  of two concurrent devices under the existing office-session model.
- **Management:** branch visibility, owners, vehicles, operational configuration,
  inspections and reports.
- **Super Admin:** security-sensitive administration. At most two distinct
  full-control users; legacy Master Key users also count.

## Core records and rules

Branch, Rank, Route, Profile, Role, Marshal Assignment, Owner, Vehicle, Load,
Patrol Report, Office, Office Session, Settings and Audit Log are the existing
core entities. A vehicle can load at multiple authorised pickup points. Loads
record plate, vehicle, route, rank, direction, time, marshal and optional notes.
Both township-to-town and town-to-township movement are recorded.

The initial configurable fairness cap is eight loads per vehicle per SAST day.
Server-side assignment, vehicle approval and route validation must precede a
load insert; a browser-side warning is not sufficient enforcement.

Owners have identity/contact information and linked vehicles. Vehicles have
plate, make/model, seats, branch, assigned route and a unique QR token. Stickers
resolve to the vehicle rather than granting authentication or authority.

## Reporting and interpretation

Daily views show recorded movement by rank, route and vehicle. Green/amber/red
indicators describe recency of recorded activity, not measured passenger demand.
Balanced directional flow compares recorded outward and return loads.

Owner reports should cover the previous SAST calendar month: vehicles, loads,
pickup ranks/routes and patrol issues. On-demand reports, CSV and print-to-PDF
are delivered; automatic email/PDF scheduling requires an email service and
job infrastructure and is a separate release item.

## Delivery phases

1. Foundation: reliable sign-in, registrations, assigned load capture, daily
   summaries, monthly reporting and management visibility.
2. Operational control: QR stickers/readers, patrol evidence, inspection
   controls and improved fair-load rules.
3. Expansion: projector/office views, richer route analytics, device controls,
   audited multi-branch permissions and association rollout.
4. Advanced: driver/shift workflows, offline capture, native APK, long-distance
   operations, ticketing and checkpoint hardware.

## Hosting and security

Use central cloud hosting with HTTPS, a Node runtime, Supabase/PostgreSQL and R2 for
evidence in this existing implementation. Do not rely on a phone/laptop as the
sole database. Preserve password hashing, role/assignment enforcement, audit
records and restricted database accounts. Backups and restore drills must be
configured and verified by the deployment operator.

Never connect the application to the separate `futurepath` database. Timetable
service numbers are not interchangeable with operational route identifiers.
Do not import the truncated SQL fragments without a complete verified source.

## Revenue illustration

At R1.50 per recorded load, R1,000,000 gross requires 666,667 loads.
Across six months this is approximately 111,112 loads/month or 3,704/day on a
30-day-month basis. Hosting, development, support, administration, devices,
printing and field costs are not deducted.

## Acceptance gates

Test real authentication for every role; reject cross-route loads; test cap
enforcement with concurrent devices; compare reports to source records; verify
evidence access and cleanup; test QR scans on actual phones; review dependency
advisories; verify HTTPS, backups and recovery. The existence of a page or a
successful frontend build does not establish production readiness.

See `DOWNLOAD_README.md` for delivered features, setup commands and unresolved
release gates. No claim is made that the unreachable database has been seeded
or that all live integrations are verified.
