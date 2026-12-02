import { randomBytes, randomUUID, scryptSync, pbkdf2Sync } from "node:crypto";
import { mkdir, open, rm } from "node:fs/promises";
import { parseArgs } from "node:util";
import mysql from "mysql2/promise";

const { values } = parseArgs({
  options: {
    "route-id": { type: "string" },
    "route-name": { type: "string" },
    "route-code": { type: "string" },
    lat: { type: "string" },
    lng: { type: "string" },
    "email-domain": { type: "string", default: "kuwait.codeta.test" },
    "office-name": { type: "string", default: "Kuwait Route Office" },
  },
});
const domain = values["email-domain"];
let routeId = values["route-id"];
const newRoute =
  !routeId &&
  values["route-name"]?.trim().length >= 2 &&
  values["route-name"].trim().length <= 160 &&
  /^[a-z0-9-]{1,40}$/i.test(values["route-code"] ?? "");
const latitude = Number(values.lat),
  longitude = Number(values.lng);
if (
  (!newRoute &&
    (!routeId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(routeId))) ||
  (routeId && (values["route-name"] || values["route-code"])) ||
  values.lat === undefined ||
  values.lng === undefined ||
  !Number.isFinite(latitude) ||
  latitude < -90 ||
  latitude > 90 ||
  !Number.isFinite(longitude) ||
  longitude < -180 ||
  longitude > 180 ||
  !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(domain) ||
  !values["office-name"].trim() ||
  values["office-name"].length > 120
) {
  throw new Error(
    "Usage: npm run setup:five -- (--route-id <existing-Kuwait-route-UUID> OR --route-name <name> --route-code <code>) --lat <real-office-latitude> --lng <real-office-longitude> [--email-domain your-domain] [--office-name 'Office name']",
  );
}
// Local MySQL Workbench defaults: 127.0.0.1:3306, database codeta_db.
process.env.DB_HOST ??= "127.0.0.1";
process.env.DB_PORT ??= "3306";
process.env.DB_DATABASE ??= "codeta_db";
for (const name of ["DB_HOST", "DB_PORT", "DB_DATABASE", "DB_USERNAME", "DB_PASSWORD"]) {
  if (!process.env[name]) throw new Error(`Missing configuration: ${name}`);
}
if (process.env.DB_DATABASE !== "codeta_db")
  throw new Error("Account setup is restricted to codeta_db.");
process.umask(0o077);
const privateDirectory = ".codeta-private";
const credentialsFile = `${privateDirectory}/initial-logins.json`;
const staff = [
  {
    role: "super_admin",
    name: "Kuwait Super Admin",
    email: `superadmin@${domain}`,
    workspace: "Head office",
  },
  {
    role: "management",
    name: "Kuwait Management",
    email: `management@${domain}`,
    workspace: "Head office",
  },
  { role: "marshal", name: "Kuwait Marshal", email: `marshal@${domain}`, workspace: "Marshal" },
  {
    role: "patroller",
    name: "Kuwait Patroller",
    email: `patroller@${domain}`,
    workspace: "Patroller",
  },
].map((person) => ({
  ...person,
  id: randomUUID(),
  password: randomBytes(24).toString("base64url"),
}));
const officeCode = randomBytes(24).toString("base64url");
const officeSalt = randomBytes(16).toString("hex");
const officeId = randomUUID();
let connection,
  written = false,
  committed = false;
try {
  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: "codeta_db",
    connectTimeout: 5000,
  });
  await connection.beginTransaction();
  const [locks] = await connection.execute(
    "SELECT setting_key FROM codeta_app_settings WHERE setting_key = 'daily_load_cap' FOR UPDATE",
  );
  if (!locks.length) throw new Error("Run npm run db:migrate first.");
  const [admins] = await connection.execute(
    "SELECT COUNT(DISTINCT user_id) AS count FROM codeta_user_roles WHERE role IN ('super_admin','master_key')",
  );
  if (Number(admins[0].count) >= 2)
    throw new Error("Two full-control administrators already exist. No accounts were changed.");
  if (newRoute) {
    const [branches] = await connection.execute(
      "SELECT id FROM codeta_branches WHERE code='KWT' LIMIT 1",
    );
    if (!branches.length) throw new Error("Run migrations to create Kuwait Branch first.");
    routeId = randomUUID();
    await connection.execute(
      "INSERT INTO codeta_routes (id,branch_id,name,code) VALUES (?,?,?,?)",
      [routeId, branches[0].id, values["route-name"].trim(), values["route-code"].toUpperCase()],
    );
  }
  const [routes] = await connection.execute(
    "SELECT r.id, r.branch_id FROM codeta_routes r JOIN codeta_branches b ON b.id = r.branch_id WHERE r.id = ? AND b.code = 'KWT'",
    [routeId],
  );
  if (!routes.length)
    throw new Error(
      "Choose an existing operational route in Kuwait Branch, not a timetable number.",
    );
  const branchId = routes[0].branch_id;
  const [ranks] = await connection.execute(
    "SELECT id FROM codeta_ranks WHERE branch_id = ? AND code = 'A'",
    [branchId],
  );
  if (!ranks.length) throw new Error("Kuwait Rank A is missing. Run migrations first.");
  const [existingOffice] = await connection.execute(
    "SELECT id FROM codeta_subhead_offices WHERE route_id = ?",
    [routeId],
  );
  if (existingOffice.length)
    throw new Error(
      "This route already has an office. Choose another route; setup never resets an existing office’s code.",
    );
  for (const person of staff) {
    const salt = randomBytes(16);
    const hash = `scrypt$${salt.toString("base64")}$${scryptSync(person.password, salt, 64).toString("base64")}`;
    await connection.execute(
      "INSERT INTO codeta_profiles (id,email,full_name,password_hash) VALUES (?,?,?,?)",
      [person.id, person.email, person.name, hash],
    );
    await connection.execute("INSERT INTO codeta_user_roles (user_id,role) VALUES (?,?)", [
      person.id,
      person.role,
    ]);
  }
  const marshal = staff.find((person) => person.role === "marshal");
  await connection.execute(
    "INSERT INTO codeta_marshal_assignments (id,user_id,branch_id,route_id,rank_id) VALUES (?,?,?,?,?)",
    [randomUUID(), marshal.id, branchId, routeId, ranks[0].id],
  );
  await connection.execute(
    "INSERT INTO codeta_subhead_offices (id,route_id,branch_id,name,lat,lng,access_code_hash,access_code_salt) VALUES (?,?,?,?,?,?,?,?)",
    [
      officeId,
      routeId,
      branchId,
      values["office-name"].trim(),
      latitude,
      longitude,
      pbkdf2Sync(officeCode, officeSalt, 50000, 32, "sha256").toString("hex"),
      officeSalt,
    ],
  );
  await connection.execute(
    "INSERT INTO codeta_audit_log (actor_id,action,entity_type,details) VALUES (?,?,?,?)",
    [
      staff[0].id,
      "setup.five_logins",
      "initial_setup",
      JSON.stringify({ staff_count: 4, office_count: 1, route_id: routeId }),
    ],
  );
  await mkdir(privateDirectory, { recursive: true, mode: 0o700 });
  const file = await open(credentialsFile, "wx", 0o600);
  written = true;
  try {
    await file.writeFile(
      JSON.stringify(
        {
          warning:
            "PRIVATE: these are working credentials after setup succeeds. Do not email, commit, upload or include in a public ZIP. Transfer them securely to the intended users. Rotate before production use.",
          created_at: new Date().toISOString(),
          staff: staff.map(({ role, email, password, workspace }) => ({
            role,
            email,
            password,
            workspace,
          })),
          route_office: {
            workspace: "Route office",
            office_name: values["office-name"].trim(),
            access_code: officeCode,
          },
        },
        null,
        2,
      ) + "\n",
    );
    await file.sync();
  } finally {
    await file.close();
  }
  await connection.commit();
  committed = true;
  console.log(
    `Created five logins: Super Admin, Management, Marshal, Patroller and Route Office. Credentials saved privately to ${credentialsFile}. No passwords were printed.`,
  );
} catch (error) {
  if (connection) await connection.rollback();
  if (written && !committed) await rm(credentialsFile, { force: true });
  const code = error && typeof error.code === "string" ? error.code : null;
  console.error(
    code
      ? `Account setup failed (${code}). No existing credentials were reset. Check database connectivity and conflicting account/office records.`
      : error.message,
  );
  process.exitCode = 1;
} finally {
  if (connection) await connection.end();
}
