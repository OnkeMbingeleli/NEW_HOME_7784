import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import type { RowDataPacket } from "@/lib/database.server";
import { databasePool } from "@/lib/supabase.server";

const SESSION_COOKIE = "codeta_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;
const DUMMY_SALT = Buffer.from("codeta-timing-safe-dummy-salt");

export type AppRole =
  | "master_key"
  | "super_admin"
  | "management"
  | "marshal"
  | "patroller"
  | "route_office"
  | "scanner";
export type CodetaUser = {
  id: string;
  email: string;
  user_metadata: { full_name: string; surname: string | null; title: string | null };
  roles: AppRole[];
};

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function cookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-codeta_session" : SESSION_COOKIE;
}

async function passwordDigest(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

async function verifyPassword(password: string, encoded: string | undefined) {
  const [algorithm, saltValue, hashValue] = encoded?.split("$") ?? [];
  const validEncoding = algorithm === "scrypt" && !!saltValue && !!hashValue;
  const salt = validEncoding ? Buffer.from(saltValue, "base64") : DUMMY_SALT;
  const expected = validEncoding ? Buffer.from(hashValue, "base64") : Buffer.alloc(64);
  const actual = await passwordDigest(password, salt);
  return validEncoding && expected.length === actual.length && timingSafeEqual(expected, actual);
}

function toUser(row: RowDataPacket, roles: AppRole[]): CodetaUser {
  return {
    id: row.id,
    email: row.email,
    user_metadata: {
      full_name: row.full_name ?? "",
      surname: row.surname ?? null,
      title: row.title ?? null,
    },
    roles,
  };
}

export async function currentUser() {
  const token = getCookie(cookieName());
  if (!token) return null;
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    `SELECT p.id, p.email, p.full_name, p.surname, p.title, p.status
       FROM codeta_auth_sessions s
       JOIN codeta_profiles p ON p.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP`,
    [digest(token)],
  );
  const row = rows[0];
  if (!row || row.status !== "active") return null;
  const [roleRows] = await databasePool.execute<RowDataPacket[]>(
    "SELECT role FROM codeta_user_roles WHERE user_id = ?",
    [row.id],
  );
  return toUser(
    row,
    roleRows.map((entry) => entry.role as AppRole),
  );
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error("Sign in is required.");
  return user;
}

export async function requireStaff() {
  const user = await requireUser();
  if (!user.roles.some((role) => ["master_key", "super_admin", "management"].includes(role))) {
    throw new Error("Staff access is required.");
  }
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.roles.some((role) => ["master_key", "super_admin"].includes(role))) {
    throw new Error("Administrator access is required.");
  }
  return user;
}

export async function signInWithPassword(data: { email: string; password: string }) {
  const email = data.email.trim().toLowerCase();
  const emailHash = digest(email);
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO codeta_login_attempts (email_hash, failed_attempts)
       VALUES (?, 0)
       ON CONFLICT (email_hash) DO NOTHING`,
      [emailHash],
    );
    const [attemptRows] = await connection.execute<RowDataPacket[]>(
      "SELECT failed_attempts, locked_until FROM codeta_login_attempts WHERE email_hash = ? FOR UPDATE",
      [emailHash],
    );
    const attempt = attemptRows[0];
    const lockedUntil = attempt.locked_until ? new Date(attempt.locked_until) : null;
    const [accounts] = await connection.execute<RowDataPacket[]>(
      `SELECT p.id, p.email, p.full_name, p.surname, p.title, p.status, p.password_hash
           FROM codeta_profiles p WHERE p.email = ?`,
      [email],
    );
    const account = accounts[0];
    const valid = await verifyPassword(data.password, account?.password_hash);
    const locked = !!lockedUntil && lockedUntil.getTime() > Date.now();
    if (!account || !valid || account.status !== "active" || locked) {
      if (!locked) {
        const attempts = lockedUntil ? 1 : Number(attempt.failed_attempts) + 1;
        const lock =
          attempts >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : null;
        await connection.execute(
          "UPDATE codeta_login_attempts SET failed_attempts = ?, locked_until = ? WHERE email_hash = ?",
          [attempts, lock, emailHash],
        );
      }
      await connection.commit();
      return { ok: false as const, reason: "Invalid email or password." };
    }

    await connection.execute("DELETE FROM codeta_login_attempts WHERE email_hash = ?", [emailHash]);
    const token = randomBytes(32).toString("base64url");
    await connection.execute(
      "INSERT INTO codeta_auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
      [digest(token), account.id, new Date(Date.now() + SESSION_SECONDS * 1000)],
    );
    await connection.commit();

    setCookie(cookieName(), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    const [roles] = await databasePool.execute<RowDataPacket[]>(
      "SELECT role FROM codeta_user_roles WHERE user_id = ?",
      [account.id],
    );
    return {
      ok: true as const,
      user: toUser(
        account,
        roles.map((entry) => entry.role as AppRole),
      ),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function signOutCurrent() {
  const token = getCookie(cookieName());
  if (token) {
    await databasePool.execute("DELETE FROM codeta_auth_sessions WHERE token_hash = ?", [
      digest(token),
    ]);
  }
  deleteCookie(cookieName(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return { ok: true };
}

export async function makePasswordHash(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await passwordDigest(password, salt)).toString("base64")}`;
}

export async function createStaffAccount(input: {
  email: string;
  full_name: string;
  surname?: string;
  title?: string;
  password: string;
  roles: AppRole[];
}) {
  const id = randomUUID();
  const password_hash = await makePasswordHash(input.password);
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    if (input.roles.some((role) => ["super_admin", "master_key"].includes(role))) {
      await connection.execute(
        "SELECT setting_key FROM codeta_app_settings WHERE setting_key = 'daily_load_cap' FOR UPDATE",
      );
      const [admins] = await connection.execute<RowDataPacket[]>(
        "SELECT COUNT(DISTINCT user_id) AS count FROM codeta_user_roles WHERE role IN ('super_admin','master_key')",
      );
      if (Number(admins[0]?.count ?? 0) >= 2)
        throw new Error("CODETA is limited to two full-control administrators.");
    }

    await connection.execute(
      "INSERT INTO codeta_profiles (id, email, password_hash, full_name, surname, title) VALUES (?, ?, ?, ?, ?, ?)",
      [
        id,
        input.email.trim().toLowerCase(),
        password_hash,
        input.full_name.trim(),
        input.surname ?? null,
        input.title ?? null,
      ],
    );
    for (const role of input.roles) {
      await connection.execute("INSERT INTO codeta_user_roles (user_id, role) VALUES (?, ?)", [
        id,
        role,
      ]);
    }
    await connection.commit();
    return id;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function createFieldAccount(input: {
  email: string;
  full_name: string;
  surname?: string;
  password: string;
  role: "marshal" | "patroller" | "route_office" | "scanner";
}) {
  await requireAdmin();
  return createStaffAccount({
    ...input,
    roles: [input.role],
  });
}
