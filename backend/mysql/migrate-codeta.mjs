import { readFile, readdir } from "node:fs/promises";
import mysql from "mysql2/promise";

// Defaults match a standard local MySQL Workbench connection (127.0.0.1:3306).
// Only the user name and password must be supplied.
const config = {
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  database: process.env.DB_DATABASE ?? "codeta_db",
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
};
const missing = ["DB_USERNAME", "DB_PASSWORD"].filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing database configuration: ${missing.join(", ")}`);
if (config.database !== "codeta_db") {
  throw new Error("CODETA migrations are restricted to the separate codeta_db database.");
}
if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
  throw new Error("DB_PORT must be an integer between 1 and 65535.");
}

const migrationDirectory = new URL("./", import.meta.url);
const migrationFiles = (await readdir(migrationDirectory))
  .filter((name) => /^\d+_.*\.sql$/i.test(name) && name !== "000_create_database.sql")
  .sort();
if (!migrationFiles.length) throw new Error("No CODETA MySQL migrations were found.");

// Connect WITHOUT selecting a database: 000_create_database.sql creates codeta_db
// on a fresh server and every file then runs its own `USE codeta_db;`. This is
// the same sequence MySQL Workbench uses when the files are run in order.
const connection = await mysql.createConnection({
  host: config.host,
  port: config.port,
  user: config.user,
  password: config.password,
  charset: "utf8mb4",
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
