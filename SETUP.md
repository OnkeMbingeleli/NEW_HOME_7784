# CODETA setup

CODETA uses a Node.js server, its own MySQL database (`codeta_db`), and
Cloudflare R2 for patrol evidence. The MySQL Workbench connection name
(`newhome`) identifies the server connection; it is not the application
database. CODETA must not use or alter the separate `futurepath` database.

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

Use a dedicated MySQL account with access only to the CODETA tables. Do not use
the MySQL `root` account in a deployed application. `.env.mysql` is gitignored.

The migration creates `codeta_db` if needed and creates CODETA tables only
inside that database. Never point CODETA's `.env.mysql` at `futurepath`.

## Install and migrate

```sh
npm install
npm run db:migrate
```

The migration runner applies numbered SQL files in order. The migrations create
`codeta_` tables and seed the baseline branch, ranks, settings, and the supplied
pickup/drop-off timetable data in `codeta_route_services`. These timetable
services are separate from operational routes in `codeta_routes`; timetable
numbers are not used to invent operational route codes. The migration does not
alter or delete any other database.

## Create the first staff account

Set these variables in the local shell, then run `npm run setup:staff`:

```text
CODETA_USER_EMAIL
CODETA_USER_PASSWORD  (12 or more characters)
CODETA_USER_NAME
CODETA_USER_ROLE      (master_key, super_admin, management, marshal, patroller)
```

The script stores a salted scrypt password hash and never prints the password.
New account creation is deliberately an explicit server-side setup action;
public sign-up is not enabled.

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
