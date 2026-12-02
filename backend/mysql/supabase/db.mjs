import { readFileSync } from "node:fs";
import pg from "pg";

// Turns mysql2-style `?` placeholders into Postgres `$1, $2, ...`.
export function toPgPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

// Connects to Supabase (or any Postgres) using DATABASE_URL.
// Supabase dashboard -> Connect -> copy the "Session pooler" or "Direct connection"
// string (project ref mbbiewnjsjwxknskbltz) and put your database password in it.
// Do not use the Transaction pooler (port 6543) for migrations or account setup.
export async function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Missing DATABASE_URL. Copy the connection string from Supabase -> Connect and set it in your environment.",
    );
  }
  const host = new URL(url).hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  // Supabase requires TLS. Set DB_SSL_CA_FILE to Supabase's CA certificate to fully
  // verify the server; without it the connection is encrypted but not verified.
  const ssl = isLocal
    ? false
    : process.env.DB_SSL_CA_FILE
      ? { ca: readFileSync(process.env.DB_SSL_CA_FILE, "utf8") }
      : { rejectUnauthorized: false };
  const client = new pg.Client({ connectionString: url, ssl, connectionTimeoutMillis: 10000 });
  await client.connect();
  return {
    // Several statements at once (no parameters).
    query: (sql) => client.query(sql),
    // Parameterised statement with `?` placeholders; resolves to [rows, result].
    async execute(sql, params = []) {
      const result = await client.query(toPgPlaceholders(sql), params);
      return [result.rows, result];
    },
    beginTransaction: () => client.query("BEGIN"),
    commit: () => client.query("COMMIT"),
    rollback: () => client.query("ROLLBACK"),
    end: () => client.end(),
  };
}
