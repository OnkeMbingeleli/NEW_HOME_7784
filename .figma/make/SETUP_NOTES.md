# Initial import setup

- Added executable `install` and `dev` scripts. Installation uses `npm ci`;
  development runs the existing Node/Vite entry point directly, preserving
  `.env.mysql` loading and binding to the required `PORT`.
- `figma make verify-bootstrap` passed, including preflight, installation, and
  an HTTP startup check. This does not validate MySQL or R2 connectivity, or
  confirm that the previously requested environment settings have been saved.
- `figma make verify-deploy-preview --skip` reported `state: skipped`.
  This TanStack Start application requires a Node runtime and MySQL, rather
  than a static site. Its production entry point is
  `backend/mysql/start-server.mjs`, serving `dist/client` and `dist/server/server.js`.
- `figma make verify-deploy` failed because `.figma/make/deploy` is missing.
  No misleading static deployment script was added. Deployment requires user
  confirmation of a supported Node/server deployment approach; deployment
  verification is not complete.
- Installation reported 21 dependency vulnerabilities, including 5 critical.
  Dependencies and the lockfile were not changed during setup-only repair.
  Review these separately before production deployment.

No application code, database migrations, or staff accounts were changed.
