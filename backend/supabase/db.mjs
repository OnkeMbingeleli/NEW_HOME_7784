import { readFileSync } from "node:fs";
import pg from "pg";

export function toPgPlaceholders(sql) {
  let index = 0;
  let output = "";
  let quote = "";
  for (let i = 0; i < sql.length; i += 1) {
    const character = sql[i];
    if (quote) {
      output += character;
      if (character === quote) {
        if (sql[i + 1] === quote) output += sql[++i];
        else quote = "";
      } else if (character === "\\" && sql[i + 1]) {
        output += sql[++i];
      }
    } else if (character === "'" || character === '"') {
      quote = character;
      output += character;
    } else if (character === "?") {
      output += `$${++index}`;
    } else {
      output += character;
    }
  }
  return output;
}

export async function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Missing DATABASE_URL. Copy the connection string from Supabase -> Connect and set it in .env.supabase.",
    );
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection string.");
  }
  if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
    throw new Error("DATABASE_URL must use the postgres or postgresql protocol.");
  }
  if (!parsedUrl.password) {
    throw new Error("DATABASE_URL must include the Supabase database password.");
  }
  if (/YOUR-DATABASE-PASSWORD/i.test(parsedUrl.password)) {
    throw new Error("Replace the DATABASE_URL password placeholder in .env.supabase.");
  }
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(parsedUrl.hostname);
  const ssl = isLocal
    ? false
    : process.env.DB_SSL_CA_FILE
      ? { ca: readFileSync(process.env.DB_SSL_CA_FILE, "utf8") }
      : { rejectUnauthorized: true };
  const client = new pg.Client({ connectionString: url, ssl, connectionTimeoutMillis: 10000 });
  await client.connect();
  return {
    query: (sql, params = []) => {
      const statement = toPgPlaceholders(sql);
      return params.length ? client.query(statement, params) : client.query(statement);
    },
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
