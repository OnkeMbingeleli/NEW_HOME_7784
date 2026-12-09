import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createHash, randomBytes, randomUUID, pbkdf2Sync, timingSafeEqual } from "node:crypto";
import type { RowDataPacket } from "@/lib/database.server";
import { z } from "zod";
import { requireStaff } from "@/lib/auth.server";
import { databasePool } from "@/lib/supabase.server";
import { startOfSastDay } from "@/lib/time";

const MAX_DEVICES = 2 as const;
const IDLE_MS = 30 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

function hashCode(code: string, salt: string) {
  return pbkdf2Sync(code, salt, 50_000, 32, "sha256");
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function safeHashEqual(actual: Buffer, expectedHex: string) {
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function clientIp() {
  return (getRequestHeader("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
}

async function validateAdminToken() {
  await requireStaff();
}

export const listOfficesPublic = createServerFn({ method: "GET" }).handler(async () => {
  const [offices] = await databasePool.execute<RowDataPacket[]>(
    `SELECT id, name, town, route_id, branch_id
       FROM codeta_subhead_offices ORDER BY name`,
  );
  return {
    offices: offices.map((office) => ({
      id: String(office.id),
      name: String(office.name),
      town: office.town === null ? null : String(office.town),
    })),
  };
});

export const subheadLogin = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        office_id: z.string().uuid(),
        code: z.string().min(8).max(64),
        user_agent: z.string().max(250).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const [offices] = await databasePool.execute<RowDataPacket[]>(
      `SELECT id, access_code_hash, access_code_salt
         FROM codeta_subhead_offices WHERE id = ? LIMIT 1`,
      [data.office_id],
    );
    const office = offices[0];
    if (!office) return { ok: false as const, reason: "Office not found" };

    const ipHash = sha256(clientIp());
    const [attempts] = await databasePool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS count FROM codeta_subhead_login_attempts
        WHERE office_id = ? AND attempted_at >= ?`,
      [office.id, new Date(Date.now() - ATTEMPT_WINDOW_MS)],
    );
    if (Number(attempts[0]?.count ?? 0) >= MAX_FAILED_ATTEMPTS) {
      return { ok: false as const, reason: "Too many attempts. Try again in 15 minutes." };
    }

    if (!safeHashEqual(hashCode(data.code, office.access_code_salt), office.access_code_hash)) {
      await databasePool.execute(
        "INSERT INTO codeta_subhead_login_attempts (office_id, ip_hash) VALUES (?, ?)",
        [office.id, ipHash],
      );
      return { ok: false as const, reason: "Wrong access code" };
    }

    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute("SELECT id FROM codeta_subhead_offices WHERE id = ? FOR UPDATE", [
        office.id,
      ]);
      const cutoff = new Date(Date.now() - IDLE_MS);
      await connection.execute(
        "DELETE FROM codeta_subhead_sessions WHERE office_id = ? AND last_seen_at < ?",
        [office.id, cutoff],
      );
      const [sessions] = await connection.execute<RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM codeta_subhead_sessions WHERE office_id = ?",
        [office.id],
      );
      if (Number(sessions[0]?.count ?? 0) >= MAX_DEVICES) {
        await connection.rollback();
        return {
          ok: false as const,
          reason: `Maximum ${MAX_DEVICES} devices already signed in for this office.`,
        };
      }

      const token = randomBytes(32).toString("base64url");
      await connection.execute(
        `INSERT INTO codeta_subhead_sessions (id, office_id, device_token_hash, user_agent)
         VALUES (?, ?, ?, ?)`,
        [randomUUID(), office.id, sha256(token), data.user_agent ?? null],
      );
      await connection.commit();
      return { ok: true as const, device_token: token, office_id: office.id };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

export const subheadHeartbeat = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ device_token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    const [result] = await databasePool.execute(
      `UPDATE codeta_subhead_sessions
          SET last_seen_at = CURRENT_TIMESTAMP
        WHERE device_token_hash = ? AND last_seen_at >= ?`,
      [sha256(data.device_token), new Date(Date.now() - IDLE_MS)],
    );
    const [rows] = await databasePool.execute<RowDataPacket[]>(
      "SELECT office_id FROM codeta_subhead_sessions WHERE device_token_hash = ?",
      [sha256(data.device_token)],
    );
    return {
      ok: "affectedRows" in result && result.affectedRows > 0,
      office_id: rows[0]?.office_id ?? null,
    };
  });

export const subheadLogout = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ device_token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    await databasePool.execute("DELETE FROM codeta_subhead_sessions WHERE device_token_hash = ?", [
      sha256(data.device_token),
    ]);
    return { ok: true };
  });

export const getSubheadMapData = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ device_token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    const [sessions] = await databasePool.execute<RowDataPacket[]>(
      `SELECT office_id FROM codeta_subhead_sessions
        WHERE device_token_hash = ? AND last_seen_at >= ? LIMIT 1`,
      [sha256(data.device_token), new Date(Date.now() - IDLE_MS)],
    );
    const session = sessions[0];
    if (!session) return { ok: false as const, reason: "Session expired" };

    const [officeRows] = await databasePool.execute<RowDataPacket[]>(
      `SELECT id, branch_id FROM codeta_subhead_offices WHERE id = ? LIMIT 1`,
      [session.office_id],
    );
    const currentOffice = officeRows[0];
    if (!currentOffice) return { ok: false as const, reason: "Office no longer exists" };

    const [offices] = await databasePool.execute<RowDataPacket[]>(
      `SELECT id, name, town, lat, lng, route_id, branch_id
         FROM codeta_subhead_offices WHERE branch_id = ? ORDER BY name`,
      [currentOffice.branch_id],
    );
    const [loads] = await databasePool.execute<RowDataPacket[]>(
      `SELECT route_id, recorded_at, number_plate, overload
         FROM codeta_loads WHERE branch_id = ? AND recorded_at >= ?
         ORDER BY recorded_at DESC`,
      [currentOffice.branch_id, startOfSastDay()],
    );

    const byRoute = new Map<
      string,
      { count: number; lastAt: string; lastPlate: string; overloads: number }
    >();
    for (const load of loads) {
      const current = byRoute.get(load.route_id) ?? {
        count: 0,
        lastAt: load.recorded_at,
        lastPlate: load.number_plate,
        overloads: 0,
      };
      current.count += 1;
      if (load.overload) current.overloads += 1;
      byRoute.set(load.route_id, current);
    }
    return {
      ok: true as const,
      my_office_id: session.office_id,
      offices: offices.map((office) => {
        const stats = byRoute.get(office.route_id);
        return {
          id: String(office.id),
          name: String(office.name),
          town: office.town === null ? null : String(office.town),
          lat: Number(office.lat),
          lng: Number(office.lng),
          route_id: String(office.route_id),
          branch_id: String(office.branch_id),
          today_count: stats?.count ?? 0,
          last_at: stats?.lastAt ?? (null as string | null),
          last_plate: stats?.lastPlate ?? (null as string | null),
          overloads: stats?.overloads ?? 0,
        };
      }),
    };
  });

export const adminListOffices = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ access_token: z.string().optional() }).parse(input))
  .handler(async () => {
    await validateAdminToken();
    const [offices] = await databasePool.execute<RowDataPacket[]>(
      "SELECT id, route_id, branch_id, name, town, lat, lng FROM codeta_subhead_offices ORDER BY name",
    );
    const [sessions] = await databasePool.execute<RowDataPacket[]>(
      `SELECT id, office_id, user_agent, last_seen_at
         FROM codeta_subhead_sessions ORDER BY last_seen_at DESC`,
    );
    const [routes] = await databasePool.execute<RowDataPacket[]>(
      "SELECT id, name, code, branch_id FROM codeta_routes ORDER BY name",
    );
    return {
      offices: offices.map((office) => ({
        id: String(office.id),
        route_id: String(office.route_id),
        branch_id: String(office.branch_id),
        name: String(office.name),
        town: office.town === null ? null : String(office.town),
        lat: Number(office.lat),
        lng: Number(office.lng),
      })),
      sessions: sessions.map((session) => ({
        id: String(session.id),
        office_id: String(session.office_id),
        user_agent: session.user_agent === null ? null : String(session.user_agent),
        last_seen_at: String(session.last_seen_at),
      })),
      routes: routes.map((route) => ({
        id: String(route.id),
        name: String(route.name),
        code: String(route.code),
        branch_id: String(route.branch_id),
      })),
    };
  });

export const adminCreateOffice = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        access_token: z.string().optional(),
        route_id: z.string().uuid(),
        branch_id: z.string().uuid(),
        name: z.string().min(1).max(120),
        town: z.string().max(120).optional(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        code: z.string().min(8).max(32),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await validateAdminToken();
    const salt = randomBytes(16).toString("hex");
    await databasePool.execute(
      `INSERT INTO codeta_subhead_offices
        (id, route_id, branch_id, name, town, lat, lng, access_code_hash, access_code_salt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        data.route_id,
        data.branch_id,
        data.name,
        data.town ?? null,
        data.lat,
        data.lng,
        hashCode(data.code, salt).toString("hex"),
        salt,
      ],
    );
    return { ok: true };
  });

export const adminUpdateOffice = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        access_token: z.string().optional(),
        id: z.string().uuid(),
        name: z.string().min(1).max(120).optional(),
        town: z.string().max(120).nullable().optional(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        code: z.string().min(8).max(32).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await validateAdminToken();
    const patch: Record<string, string | number | null> = {};
    for (const key of ["name", "town", "lat", "lng"] as const) {
      if (data[key] !== undefined) patch[key] = data[key] as string | number | null;
    }
    if (data.code) {
      const salt = randomBytes(16).toString("hex");
      patch.access_code_salt = salt;
      patch.access_code_hash = hashCode(data.code, salt).toString("hex");
    }
    const fields = Object.keys(patch);
    if (!fields.length) throw new Error("No office changes provided.");
    await databasePool.execute(
      `UPDATE codeta_subhead_offices SET ${fields.map((field) => `\`${field}\` = ?`).join(", ")} WHERE id = ?`,
      [...fields.map((field) => patch[field]), data.id],
    );
    if (data.code) {
      await databasePool.execute("DELETE FROM codeta_subhead_sessions WHERE office_id = ?", [data.id]);
      await databasePool.execute("DELETE FROM codeta_subhead_login_attempts WHERE office_id = ?", [
        data.id,
      ]);
    }
    return { ok: true };
  });

export const adminDeleteOffice = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ access_token: z.string().optional(), id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    await validateAdminToken();
    await databasePool.execute("DELETE FROM codeta_subhead_offices WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adminKickSession = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ access_token: z.string().optional(), id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    await validateAdminToken();
    await databasePool.execute("DELETE FROM codeta_subhead_sessions WHERE id = ?", [data.id]);
    return { ok: true };
  });
