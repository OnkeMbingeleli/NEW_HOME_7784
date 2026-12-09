import { requireUser } from "@/lib/auth.server";
import { databasePool } from "@/lib/supabase.server";
import type { RowDataPacket } from "@/lib/database.server";

export async function resolveSticker(data: { plate: string; token: string }) {
  const user = await requireUser();
  if (
    !user.roles.some((role) =>
      [
        "marshal",
        "patroller",
        "route_office",
        "scanner",
        "management",
        "super_admin",
        "master_key",
      ].includes(role),
    )
  ) {
    throw new Error("Operations access is required.");
  }
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    `SELECT v.number_plate, v.active, o.status AS owner_status
       FROM codeta_vehicles v JOIN codeta_owners o ON o.id = v.owner_id
      WHERE v.number_plate = ? AND v.qr_token = ? LIMIT 1`,
    [data.plate.trim().toUpperCase(), data.token],
  );
  if (!rows[0]) throw new Error("This sticker does not match a registered vehicle.");
  if (!rows[0].active || rows[0].owner_status !== "approved") {
    throw new Error("This vehicle or its owner is not approved for operations.");
  }
  return { plate: String(rows[0].number_plate) };
}
