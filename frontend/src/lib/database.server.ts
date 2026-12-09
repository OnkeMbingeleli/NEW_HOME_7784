import { readFileSync } from "node:fs";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

export type RowDataPacket = QueryResultRow;
export type ResultSetHeader = { affectedRows: number };

type Queryable = Pick<Pool, "query"> | Pick<PoolClient, "query">;

function getConnectionString() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "Missing DATABASE_URL. Configure the Supabase Postgres connection string in .env.supabase.",
    );
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL is not a valid Postgres connection string.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error("DATABASE_URL must use the postgres or postgresql protocol.");
  }
  if (!url.password) {
    throw new Error("DATABASE_URL must include the Supabase database password.");
  }
  if (/YOUR-DATABASE-PASSWORD/i.test(url.password)) {
    throw new Error("Replace the DATABASE_URL password placeholder in .env.supabase.");
  }
  return { connectionString, isLocal: ["localhost", "127.0.0.1", "::1"].includes(url.hostname) };
}

function toPostgresSql(sql: string) {
  let placeholder = 0;
  return sql
    .replace(/`([^`]+)`/g, '"$1"')
    .replace(
      /DATE\s*\(\s*CONVERT_TZ\s*\(\s*UTC_TIMESTAMP\(\)\s*,\s*'\+00:00'\s*,\s*'\+02:00'\s*\)\s*\)/gi,
      "(CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Johannesburg')::date",
    )
    .replace(/UTC_TIMESTAMP\(\)/gi, "CURRENT_TIMESTAMP")
    .replace(/INTERVAL\s+(\d+)\s+DAY/gi, "INTERVAL '$1 days'")
    .replace(/JSON_OBJECT\s*\(/gi, "jsonb_build_object(")
    .replace(/\?/g, () => `$${++placeholder}`);
}

let pool: Pool | undefined;

function getPool() {
  if (!pool) {
    const config = getConnectionString();
    const caFile = process.env.DB_SSL_CA_FILE?.trim();
    pool = new Pool({
      connectionString: config.connectionString,
      max: 10,
      connectionTimeoutMillis: 10_000,
      ssl: config.isLocal
        ? false
        : {
            rejectUnauthorized: true,
            ...(caFile ? { ca: readFileSync(caFile, "utf8") } : {}),
          },
    });
  }
  return pool;
}

async function execute<T = RowDataPacket[]>(
  connection: Queryable,
  sql: string,
  values: unknown[] = [],
): Promise<[T, ResultSetHeader]> {
  const statement = toPostgresSql(sql);
  const result = values.length
    ? await connection.query(statement, values)
    : await connection.query(statement);
  const resultHeader = { affectedRows: result.rowCount ?? 0 };
  const rowsOrHeader =
    result.command === "SELECT" || result.command === "SHOW" ? result.rows : resultHeader;
  return [rowsOrHeader as T, resultHeader];
}

function connectionFor(client: PoolClient) {
  return {
    execute: <T = RowDataPacket[]>(sql: string, values?: unknown[]) =>
      execute<T>(client, sql, values),
    query: <T = RowDataPacket[]>(sql: string, values?: unknown[]) =>
      execute<T>(client, sql, values),
    beginTransaction: () => client.query("BEGIN"),
    commit: () => client.query("COMMIT"),
    rollback: () => client.query("ROLLBACK"),
    release: () => client.release(),
  };
}

export const databasePool = {
  execute: <T = RowDataPacket[]>(sql: string, values?: unknown[]) =>
    execute<T>(getPool(), sql, values),
  async getConnection() {
    return connectionFor(await getPool().connect());
  },
};
