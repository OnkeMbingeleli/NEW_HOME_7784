import { createServerFn } from "@tanstack/react-start";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { currentUser, requireAdmin, requireStaff, requireUser } from "@/lib/auth.server";
import { mysqlPool } from "@/lib/mysql.server";

const TABLES = [
  "branches",
  "routes",
  "ranks",
  "profiles",
  "user_roles",
  "marshal_assignments",
  "owners",
  "vehicles",
  "loads",
  "patrol_reports",
  "route_alerts",
  "emergency_reports",
  "vehicle_reports",
  "assistance_requests",
  "app_settings",
] as const;
const tableSchema = z.enum(TABLES);
const filterSchema = z.object({
  field: z.string().regex(/^[a-z_][a-z0-9_]*$/i),
  op: z.enum(["eq", "gte", "gt", "lte", "lt", "in"]),
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.union([z.string(), z.number()])),
  ]),
});
const operationSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("select"),
    table: tableSchema,
    columns: z.string().max(2000).default("*"),
    filters: z.array(filterSchema).max(20).default([]),
    order: z
      .object({ field: z.string().regex(/^[a-z_][a-z0-9_]*$/i), ascending: z.boolean() })
      .optional(),
    limit: z.number().int().min(0).max(1000).optional(),
    count: z.boolean().optional(),
    head: z.boolean().optional(),
  }),
  z.object({
    op: z.literal("insert"),
    table: tableSchema,
    rows: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
    returning: z.string().max(2000).optional(),
  }),
  z.object({
    op: z.literal("update"),
    table: tableSchema,
    values: z.record(z.string(), z.unknown()),
    filters: z.array(filterSchema).min(1).max(20),
    returning: z.string().max(2000).optional(),
  }),
  z.object({
    op: z.literal("delete"),
    table: tableSchema,
    filters: z.array(filterSchema).min(1).max(20),
  }),
]);

type TableName = (typeof TABLES)[number];
type User = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
type Filter = z.infer<typeof filterSchema>;
type SqlValue = string | number | boolean | Date | Buffer | Uint8Array | null;
type JsonValue = string | number | boolean | null | JsonValue[] | JsonRecord;
type JsonRecord = { [key: string]: JsonValue };
type QueryResponse = { data: JsonRecord[] | null; count: number | null };

const SQL_TABLE: Record<TableName, string> = {
  branches: "codeta_branches",
  routes: "codeta_routes",
  ranks: "codeta_ranks",
  profiles: "codeta_profiles",
  user_roles: "codeta_user_roles",
  marshal_assignments: "codeta_marshal_assignments",
  owners: "codeta_owners",
  vehicles: "codeta_vehicles",
  loads: "codeta_loads",
  patrol_reports: "codeta_patrol_reports",
  route_alerts: "codeta_route_alerts",
  emergency_reports: "codeta_emergency_reports",
  vehicle_reports: "codeta_vehicle_reports",
  assistance_requests: "codeta_assistance_requests",
  app_settings: "codeta_app_settings",
};

const COLUMN_MAP: Partial<Record<TableName, Record<string, string>>> = {
  app_settings: { key: "setting_key", value: "setting_value" },
};

function isStaff(user: User) {
  return user.roles.some((role) => ["master_key", "super_admin", "management"].includes(role));
}

function isAdmin(user: User) {
  return user.roles.some((role) => ["master_key", "super_admin"].includes(role));
}

function sqlIdentifier(value: string) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error("Invalid database field.");
  return `\`${value}\``;
}

function sqlColumn(table: TableName, value: string) {
  return sqlIdentifier(COLUMN_MAP[table]?.[value] ?? value);
}

function sqlColumns(table: TableName, columns: string) {
  if (columns.trim() === "*") {
    if (table === "profiles") {
      return "`id`, `email`, `full_name`, `surname`, `title`, `status`, `created_at`, `updated_at`";
    }
    return "*";
  }
  return columns
    .split(",")
    .map((column) => {
      const trimmed = column.trim();
      if (!/^[a-z_][a-z0-9_]*$/i.test(trimmed)) throw new Error("Invalid select field.");
      if (table === "profiles" && trimmed === "password_hash") {
        throw new Error("Password hashes are not available through the data API.");
      }
      const mapped = sqlColumn(table, trimmed);
      return table === "app_settings" && (trimmed === "key" || trimmed === "value")
        ? `${mapped} AS \`${trimmed}\``
        : mapped;
    })
    .join(", ");
}

function buildWhere(filters: Filter[], table?: TableName) {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  for (const filter of filters) {
    const column = table ? sqlColumn(table, filter.field) : sqlIdentifier(filter.field);
    if (filter.op === "in") {
      const values = filter.value as unknown[];
      if (!values.length) {
        clauses.push("1 = 0");
      } else {
        clauses.push(`${column} IN (${values.map(() => "?").join(", ")})`);
        params.push(...(values as SqlValue[]));
      }
    } else if (filter.value === null && filter.op === "eq") {
      clauses.push(`${column} IS NULL`);
    } else {
      const operator = { eq: "=", gte: ">=", gt: ">", lte: "<=", lt: "<" }[filter.op];
      clauses.push(`${column} ${operator} ?`);
      params.push(filter.value as SqlValue);
    }
  }
  return { sql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

function identityFilter(table: TableName, user: User | null, filters: Filter[]) {
  if (!user) return filters;
  if (!user) return filters;
  if (isStaff(user)) return filters;
  const selfField: Partial<Record<TableName, string>> = {
    profiles: "id",
    user_roles: "user_id",
    marshal_assignments: "user_id",
    loads: "marshal_id",
    patrol_reports: "patroller_id",
    route_alerts: "marshal_id",
    emergency_reports: "reporter_id",
    vehicle_reports: "reporter_id",
    assistance_requests: "requester_id",
  };
  const field = selfField[table];
  if (!field) throw new Error("This data is available only to CODETA staff.");
  return [...filters, { field, op: "eq" as const, value: user.id }];
}

async function authorize(
  user: User | null,
  op: string,
  table: TableName,
  rows?: Record<string, unknown>[],
) {
  if (op === "select" && ["branches", "routes", "ranks"].includes(table)) return;
  if (!user) throw new Error("Sign in is required.");
  if (op === "select") {
    if (
      [
        "profiles",
        "user_roles",
        "marshal_assignments",
        "loads",
        "patrol_reports",
        "route_alerts",
        "emergency_reports",
        "vehicle_reports",
        "assistance_requests",
      ].includes(table)
    ) {
      if (!isStaff(user)) return;
    }
    if (table === "app_settings" && !isStaff(user) && !user.roles.includes("marshal")) {
      throw new Error("This data is available only to staff.");
    }
    if (["owners", "vehicles"].includes(table) || table === "app_settings") {
      if (!isStaff(user) && !user.roles.includes("marshal")) {
        throw new Error("This data is available only to CODETA staff.");
      }
    }
    return;
  }

  if (op === "insert") {
    if (table === "user_roles" && isAdmin(user)) return;
    if (table === "loads" && user.roles.includes("marshal")) {
      if (rows?.some((row) => row.marshal_id !== user.id))
        throw new Error("A marshal can only record their own loads.");
      return;
    }
    if (table === "patrol_reports" && (user.roles.includes("patroller") || isAdmin(user))) {
      if (rows?.some((row) => row.patroller_id !== user.id) && !isStaff(user)) {
        throw new Error("A patroller can only submit their own reports.");
      }
      return;
    }
    if (table === "route_alerts" && user.roles.includes("marshal")) {
      if (rows?.some((row) => row.marshal_id !== user.id))
        throw new Error("A marshal can only create their own route alerts.");
      return;
    }
    if (table === "emergency_reports" && user.roles.includes("marshal")) {
      if (rows?.some((row) => row.reporter_id !== user.id))
        throw new Error("A marshal can only create their own reports.");
      return;
    }
    if (table === "vehicle_reports" && user.roles.includes("marshal")) {
      if (rows?.some((row) => row.reporter_id !== user.id))
        throw new Error("A marshal can only create their own reports.");
      return;
    }
    if (table === "assistance_requests" && user.roles.includes("marshal")) {
      if (rows?.some((row) => row.requester_id !== user.id))
        throw new Error("A marshal can only create their own requests.");
      return;
    }
    if (table === "marshal_assignments" && isAdmin(user)) return;
    throw new Error("You do not have permission to create this record.");
  }

  if (op === "update") {
    if (
      isStaff(user) &&
      [
        "owners",
        "vehicles",
        "loads",
        "patrol_reports",
        "route_alerts",
        "emergency_reports",
        "vehicle_reports",
        "assistance_requests",
        "marshal_assignments",
      ].includes(table)
    )
      return;
    throw new Error("You do not have permission to update this record.");
  }

  if (op === "delete") {
    if (
      isAdmin(user) &&
      [
        "owners",
        "vehicles",
        "loads",
        "patrol_reports",
        "route_alerts",
        "emergency_reports",
        "vehicle_reports",
        "assistance_requests",
        "marshal_assignments",
        "user_roles",
        "routes",
        "ranks",
      ].includes(table)
    )
      return;
    throw new Error("Administrator access is required to delete records.");
  }
}

function prepareRow(table: TableName, row: Record<string, unknown>, user: User | null) {
  const output = { ...row };
  if (table === "app_settings" && "key" in output) {
    output.setting_key = output.key;
    delete output.key;
  }
  if (table === "profiles") {
    throw new Error("Profile changes must use dedicated authentication actions.");
  }
  if (
    table === "user_roles" &&
    output.role === "master_key" &&
    !user?.roles.includes("master_key")
  ) {
    throw new Error("Only a Master Key account can grant the Master Key role.");
  }
  for (const field of ["evidence_paths", "details", "setting_value", "skills", "required_skills"]) {
    if (
      output[field] !== undefined &&
      output[field] !== null &&
      typeof output[field] !== "string"
    ) {
      output[field] = JSON.stringify(output[field]);
    }
  }
  return output;
}

function sqlValue(value: unknown): SqlValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value instanceof Date ||
    Buffer.isBuffer(value) ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  if (value === undefined) return null;
  return JSON.stringify(value);
}

function toJsonValue(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Database returned a non-finite number.");
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value.toString("base64");
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (typeof value === "object") {
    const output: JsonRecord = {};
    for (const [key, nested] of Object.entries(value)) output[key] = toJsonValue(nested);
    return output;
  }
  throw new Error("Database returned an unsupported value.");
}

function toPlainRow(row: RowDataPacket): JsonRecord {
  const output: JsonRecord = {};
  for (const [key, value] of Object.entries(row)) output[key] = toJsonValue(value);
  return output;
}

async function runQuery(input: z.infer<typeof operationSchema>): Promise<QueryResponse> {
  const user = await currentUser();
  await authorize(user, input.op, input.table, "rows" in input ? input.rows : undefined);
  const table = SQL_TABLE[input.table];
  if (input.op === "select") {
    const filters = identityFilter(input.table, user, input.filters);
    const where = buildWhere(filters, input.table);
    let order = "";
    if (input.order) {
      order = ` ORDER BY ${sqlColumn(input.table, input.order.field)} ${input.order.ascending ? "ASC" : "DESC"}`;
    }
    const limit = input.limit === undefined ? "" : " LIMIT ?";
    const countLimit = input.limit === undefined ? [] : [input.limit];
    let countRows: RowDataPacket[] = [];
    if (input.count) {
      [countRows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS count FROM \`${table}\` ${where.sql}`,
        where.params,
      );
    }
    if (input.head) return { data: null, count: countRows[0]?.count ?? null };
    const [rows] = await mysqlPool.execute<RowDataPacket[]>(
      `SELECT ${sqlColumns(input.table, input.columns)} FROM \`${table}\` ${where.sql}${order}${limit}`,
      [...where.params, ...countLimit],
    );
    const plainRows = rows.map(toPlainRow);
    return { data: plainRows, count: input.count ? Number(countRows[0]?.count ?? 0) : null };
  }

  if (input.op === "insert") {
    const connection = await mysqlPool.getConnection();
    try {
      await connection.beginTransaction();
      if (input.table === "user_roles" && input.rows.some((row) => row.role === "super_admin")) {
        await connection.execute(
          "SELECT setting_key FROM codeta_app_settings WHERE setting_key = 'daily_load_cap' FOR UPDATE",
        );
        for (const row of input.rows.filter((candidate) => candidate.role === "super_admin")) {
          const userId = String(row.user_id ?? "");
          const [existing] = await connection.execute<RowDataPacket[]>(
            "SELECT COUNT(*) AS count FROM codeta_user_roles WHERE user_id = ? AND role = 'super_admin'",
            [userId],
          );
          if (Number(existing[0]?.count ?? 0) > 0) continue;
          const [admins] = await connection.execute<RowDataPacket[]>(
            "SELECT COUNT(DISTINCT user_id) AS count FROM codeta_user_roles WHERE role = 'super_admin'",
          );
          if (Number(admins[0]?.count ?? 0) >= 3) {
            throw new Error("CODETA is limited to three Super Admin accounts.");
          }
        }
      }
      const inserted: JsonRecord[] = [];
      for (const source of input.rows) {
        const row = prepareRow(input.table, source, user);
        if (input.table === "loads") {
          const plate = String(row.number_plate ?? "")
            .trim()
            .toUpperCase();
          row.number_plate = plate;
          const [settings] = await connection.execute<RowDataPacket[]>(
            "SELECT setting_value FROM codeta_app_settings WHERE setting_key = 'daily_load_cap'",
          );
          const capValue = settings[0]?.setting_value;
          const cap = Number(typeof capValue === "string" ? JSON.parse(capValue) : (capValue ?? 8));
          await connection.execute(
            `INSERT INTO codeta_load_daily_counters (number_plate, load_date, load_count)
             SELECT ?, DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+02:00')), COUNT(*)
               FROM codeta_loads
              WHERE number_plate = ?
                AND recorded_at >= DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+02:00'))
                AND recorded_at < DATE_ADD(DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+02:00')), INTERVAL 1 DAY)
             ON DUPLICATE KEY UPDATE load_count = load_count`,
            [plate, plate],
          );
          const [counterRows] = await connection.execute<RowDataPacket[]>(
            `SELECT load_count FROM codeta_load_daily_counters
              WHERE number_plate = ? AND load_date = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+02:00'))
              FOR UPDATE`,
            [plate],
          );
          const currentCount = Number(counterRows[0]?.load_count ?? 0);
          if (currentCount >= cap)
            throw new Error(`${plate} has reached the daily load cap of ${cap}.`);
          await connection.execute(
            `UPDATE codeta_load_daily_counters SET load_count = load_count + 1
              WHERE number_plate = ? AND load_date = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+02:00'))`,
            [plate],
          );
        }
        const values: Record<string, unknown> = {
          ...(!["user_roles", "app_settings"].includes(input.table) ? { id: randomUUID() } : {}),
          ...(input.table === "patrol_reports" ? { evidence_paths: JSON.stringify([]) } : {}),
          ...row,
        };
        const names = Object.keys(values);
        await connection.execute<ResultSetHeader>(
          `INSERT INTO \`${table}\` (${names.map((name) => sqlColumn(input.table, name)).join(", ")})
           VALUES (${names.map(() => "?").join(", ")})`,
          names.map((name) => sqlValue(values[name])),
        );
        if (input.returning && values.id) {
          const returnedIds = [values.id];
          const [resultRows] = await connection.query<RowDataPacket[]>(
            `SELECT ${sqlColumns(input.table, input.returning)} FROM \`${table}\` WHERE \`id\` = ?`,
            returnedIds,
          );
          inserted.push(...resultRows.map(toPlainRow));
        }
      }
      await connection.commit();
      return { data: input.returning ? inserted : null, count: input.rows.length };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  if (input.op === "update") {
    const actor = await requireUser();
    const values = prepareRow(input.table, input.values, actor);
    const whereFilters = identityFilter(input.table, actor, input.filters);
    const where = buildWhere(whereFilters, input.table);
    const names = Object.keys(values);
    if (!names.length) throw new Error("No values to update.");
    const [result] = await mysqlPool.execute<ResultSetHeader>(
      `UPDATE \`${table}\` SET ${names.map((name) => `${sqlColumn(input.table, name)} = ?`).join(", ")} ${where.sql}`,
      [...names.map((name) => sqlValue(values[name])), ...where.params],
    );
    return { data: null, count: result.affectedRows };
  }

  const actor = await requireAdmin();
  const where = buildWhere(input.filters, input.table);
  const connection = await mysqlPool.getConnection();
  try {
    await connection.beginTransaction();
    if (input.table === "user_roles") {
      const roleFilter = input.filters.find(
        (filter) => filter.field === "role" && filter.op === "eq",
      );
      if (!roleFilter || typeof roleFilter.value !== "string") {
        throw new Error("Role assignments must be deleted by a specific user and role.");
      }
      if (roleFilter.value === "master_key" && !actor.roles.includes("master_key")) {
        throw new Error("Only a Master Key account can revoke the Master Key role.");
      }
      if (roleFilter.value === "super_admin") {
        await connection.execute(
          "SELECT setting_key FROM codeta_app_settings WHERE setting_key = 'daily_load_cap' FOR UPDATE",
        );
        const [matchingRows] = await connection.execute<RowDataPacket[]>(
          `SELECT COUNT(*) AS count FROM \`${table}\` ${where.sql}`,
          where.params,
        );
        const [allRows] = await connection.execute<RowDataPacket[]>(
          `SELECT COUNT(*) AS count FROM \`${table}\` WHERE role = 'super_admin'`,
        );
        if (Number(allRows[0]?.count ?? 0) - Number(matchingRows[0]?.count ?? 0) < 1) {
          throw new Error("The last Super Admin account cannot be removed.");
        }
      }
    }
    const [result] = await connection.execute<ResultSetHeader>(
      `DELETE FROM \`${table}\` ${where.sql}`,
      where.params,
    );
    await connection.commit();
    return { data: null, count: result.affectedRows };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export const queryCodeta = createServerFn({ method: "POST" })
  .validator((input: unknown) => operationSchema.parse(input))
  .handler(async ({ data }): Promise<QueryResponse> => runQuery(data));

export const rpcCodeta = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        name: z.enum(["register_owner", "get_vehicle_for_operations"]),
        args: z.record(z.string(), z.unknown()).default({}),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (data.name === "get_vehicle_for_operations") {
      const user = await requireUser();
      if (!user.roles.includes("marshal") && !isStaff(user))
        throw new Error("Marshal access is required.");
      const plate = z.string().min(3).max(24).parse(data.args.p_number_plate).trim().toUpperCase();
      const [rows] = await mysqlPool.execute<RowDataPacket[]>(
        `SELECT id, number_plate, primary_route_id, seats, active
           FROM codeta_vehicles WHERE number_plate = ? LIMIT 1`,
        [plate],
      );
      return { data: rows.map(toPlainRow), error: null };
    }

    const owner = z
      .object({
        branch_id: z.string().uuid(),
        full_name: z.string().min(1).max(120),
        surname: z.string().min(1).max(120),
        date_of_birth: z.string().nullable().optional(),
        id_number: z.string().min(1).max(50),
        contact: z.string().min(1).max(50),
        email: z.string().email().max(255),
      })
      .parse(data.args.p_owner);
    const vehicles = z
      .array(
        z.object({
          number_plate: z.string().min(1).max(24),
          make: z.string().max(80).nullable().optional(),
          model: z.string().max(80).nullable().optional(),
          seats: z.number().int().min(4).max(30),
          primary_route_id: z.string().uuid().nullable().optional(),
        }),
      )
      .min(1)
      .max(20)
      .parse(data.args.p_vehicles);

    const connection = await mysqlPool.getConnection();
    const ownerId = randomUUID();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO codeta_owners
          (id, branch_id, full_name, surname, date_of_birth, id_number, contact, email, owner_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ownerId,
          owner.branch_id,
          owner.full_name.trim(),
          owner.surname.trim(),
          owner.date_of_birth ?? null,
          owner.id_number,
          owner.contact,
          owner.email.trim().toLowerCase(),
          `COD-${randomBytes(5).toString("hex").toUpperCase()}`,
        ],
      );
      for (const vehicle of vehicles) {
        await connection.execute(
          `INSERT INTO codeta_vehicles
            (id, owner_id, branch_id, number_plate, make, model, seats, primary_route_id, qr_token)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            ownerId,
            owner.branch_id,
            vehicle.number_plate.trim().toUpperCase(),
            vehicle.make ?? null,
            vehicle.model ?? null,
            vehicle.seats,
            vehicle.primary_route_id ?? null,
            randomUUID(),
          ],
        );
      }
      await connection.commit();
      return { data: ownerId, error: null };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

function r2Client() {
  const required = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length || !process.env.R2_BUCKET) {
    throw new Error(
      `Missing R2 configuration: ${[...missing, ...(!process.env.R2_BUCKET ? ["R2_BUCKET"] : [])].join(", ")}`,
    );
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export const uploadPatrolEvidence = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        path: z.string().min(1).max(500),
        contentType: z.enum([
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
          "image/heic",
          "image/heif",
        ]),
        data: z.string().max(7_000_000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const user = await requireUser();
    if (!user.roles.includes("patroller") && !isStaff(user))
      throw new Error("Patroller access is required.");
    if (!data.path.startsWith(`${user.id}/`) || data.path.includes(".."))
      throw new Error("Invalid evidence path.");
    const body = Buffer.from(data.data, "base64");
    if (body.length > 5 * 1024 * 1024) throw new Error("Evidence images must be 5 MB or smaller.");
    await r2Client().send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: data.path,
        Body: body,
        ContentType: data.contentType,
      }),
    );
    return { path: data.path };
  });

export const signedPatrolEvidence = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        paths: z.array(z.string().min(1).max(500)).max(100),
        expiresIn: z.number().int().min(30).max(900).default(300),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const user = await requireUser();
    const staff = isStaff(user);
    const client = r2Client();
    const signed = await Promise.all(
      data.paths.map(async (path) => {
        if (path.includes("..") || (!staff && !path.startsWith(`${user.id}/`))) {
          throw new Error("You cannot access this evidence file.");
        }
        const url = await getSignedUrl(
          client,
          new (await import("@aws-sdk/client-s3")).GetObjectCommand({
            Bucket: process.env.R2_BUCKET,
            Key: path,
          }),
          { expiresIn: data.expiresIn },
        );
        return { path, signedUrl: url };
      }),
    );
    return { signed };
  });

export const deletePatrolEvidence = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ paths: z.array(z.string().min(1).max(500)).max(20) }).parse(input),
  )
  .handler(async ({ data }) => {
    const user = await requireUser();
    const client = r2Client();
    for (const path of data.paths) {
      if (path.includes("..") || (!isStaff(user) && !path.startsWith(`${user.id}/`))) {
        throw new Error("You cannot delete this evidence file.");
      }
      await client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: path }));
    }
    return { ok: true };
  });

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
