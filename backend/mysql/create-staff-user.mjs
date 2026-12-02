import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";

// Local MySQL Workbench defaults: 127.0.0.1:3306, database codeta_db.
process.env.DB_HOST ??= "127.0.0.1";
process.env.DB_PORT ??= "3306";
process.env.DB_DATABASE ??= "codeta_db";
const required = [
  "DB_HOST",
  "DB_PORT",
  "DB_DATABASE",
  "DB_USERNAME",
  "DB_PASSWORD",
  "CODETA_USER_EMAIL",
  "CODETA_USER_PASSWORD",
  "CODETA_USER_NAME",
  "CODETA_USER_ROLE",
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);
if (process.env.DB_DATABASE !== "codeta_db")
  throw new Error("Staff setup is restricted to codeta_db.");

const roles = new Set([
  "master_key",
  "super_admin",
  "management",
  "marshal",
  "patroller",
  "route_office",
  "scanner",
]);
const email = process.env.CODETA_USER_EMAIL.trim().toLowerCase();
const password = process.env.CODETA_USER_PASSWORD;
const fullName = process.env.CODETA_USER_NAME.trim();
const role = process.env.CODETA_USER_ROLE;
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("CODETA_USER_EMAIL is invalid.");
if (password.length < 12 || password.length > 256)
  throw new Error("CODETA_USER_PASSWORD must be 12-256 characters.");
if (!fullName || fullName.length > 120)
  throw new Error("CODETA_USER_NAME must be 1-120 characters.");
if (!roles.has(role)) throw new Error("CODETA_USER_ROLE is not a supported CODETA role.");

const salt = randomBytes(16);
const passwordHash = `scrypt$${salt.toString("base64")}$${scryptSync(password, salt, 64).toString("base64")}`;
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_DATABASE,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
});
const id = randomUUID();

try {
  await connection.beginTransaction();
  if (role === "super_admin" || role === "master_key") {
    await connection.execute(
      "SELECT setting_key FROM codeta_app_settings WHERE setting_key = 'daily_load_cap' FOR UPDATE",
    );
    const [rows] = await connection.execute(
      "SELECT COUNT(DISTINCT user_id) AS count FROM codeta_user_roles WHERE role IN ('super_admin','master_key')",
    );
    if (Number(rows[0]?.count ?? 0) >= 2) {
      throw new Error(
        "CODETA is limited to two full-control administrators, including Master Key holders.",
      );
    }
  }
  await connection.execute(
    `INSERT INTO codeta_profiles (id, email, password_hash, full_name)
     VALUES (?, ?, ?, ?)`,
    [id, email, passwordHash, fullName],
  );
  await connection.execute("INSERT INTO codeta_user_roles (user_id, role) VALUES (?, ?)", [
    id,
    role,
  ]);
  await connection.commit();
  console.log(`Created CODETA ${role} account for ${email}.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
