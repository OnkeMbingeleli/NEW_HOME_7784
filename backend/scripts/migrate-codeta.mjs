import { readFile, readdir } from "node:fs/promises";
import mysql from "mysql2/promise";

const required = ["DB_HOST", "DB_PORT", "DB_DATABASE", "DB_USERNAME", "DB_PASSWORD"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing database configuration: ${missing.join(", ")}`);
if (process.env.DB_DATABASE !== "codeta_db") {
  throw new Error("CODETA migrations are restricted to the separate codeta_db database.");
}

const migrationDirectory = new URL("../mysql/migrations/", import.meta.url);
const migrationFiles = (await readdir(migrationDirectory))
  .filter((name) => /^\d+_.*\.sql$/i.test(name))
  .sort();
if (!migrationFiles.length) throw new Error("No CODETA MySQL migrations were found.");
const connectionOptions = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
};

const adminConnection = await mysql.createConnection(connectionOptions);
try {
  await adminConnection.query(
    "CREATE DATABASE IF NOT EXISTS codeta_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
  );
} finally {
  await adminConnection.end();
}

const connection = await mysql.createConnection({
  ...connectionOptions,
  database: "codeta_db",
  multipleStatements: true,
});
try {
  for (const migrationFile of migrationFiles) {
    const sql = await readFile(new URL(migrationFile, migrationDirectory), "utf8");
    await connection.query(sql);
  }
  console.log(`Applied ${migrationFiles.length} CODETA MySQL migration file(s) to codeta_db.`);
} finally {
  await connection.end();
}
