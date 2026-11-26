import mysql from "mysql2/promise";

const required = ["DB_HOST", "DB_PORT", "DB_DATABASE", "DB_USERNAME", "DB_PASSWORD"] as const;
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing MySQL environment variables: ${missing.join(", ")}`);
}

const port = Number(process.env.DB_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("DB_PORT must be an integer between 1 and 65535.");
}

export const mysqlPool = mysql.createPool({
  host: process.env.DB_HOST,
  port,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  connectionLimit: 10,
  waitForConnections: true,
  queueLimit: 0,
  dateStrings: true,
  supportBigNumbers: true,
  bigNumberStrings: true,
});
