import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@/lib/database.server";
import { requireStaff } from "@/lib/auth.server";
import { databasePool } from "@/lib/supabase.server";

type Operation =
  | { action: "settings"; dailyCap: number; inspections: boolean }
  | { action: "route" | "rank"; branchId: string; name: string; code: string };

export async function updateOperations(data: Operation) {
  const actor = await requireStaff();
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    if (data.action === "settings") {
      for (const [key, value] of [
        ["daily_load_cap", data.dailyCap],
        ["inspection_form_enabled", data.inspections],
      ] as const) {
        await connection.execute(
          `INSERT INTO codeta_app_settings (setting_key,setting_value)
           VALUES (?,?)
           ON CONFLICT (setting_key)
           DO UPDATE SET setting_value = EXCLUDED.setting_value`,
          [key, JSON.stringify(value)],
        );
      }
    } else {
      const [branches] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM codeta_branches WHERE id = ? AND code = 'KWT'",
        [data.branchId],
      );
      if (!branches.length) throw new Error("Select Kuwait Branch.");
      const table = data.action === "route" ? "codeta_routes" : "codeta_ranks";
      await connection.execute(`INSERT INTO ${table} (id,branch_id,name,code) VALUES (?,?,?,?)`, [
        randomUUID(),
        data.branchId,
        data.name,
        data.code.toUpperCase(),
      ]);
    }
    await connection.execute(
      "INSERT INTO codeta_audit_log (actor_id,action,entity_type,details) VALUES (?,?,?,?)",
      [actor.id, `operations.${data.action}`, "configuration", JSON.stringify(data)],
    );
    await connection.commit();
    return { ok: true };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function ownerMonthlyReport({ month, ownerId }: { month: string; ownerId: string }) {
  await requireStaff();
  const [year, monthNumber] = month.split("-").map(Number);
  const sqlDate = (date: Date) => date.toISOString().slice(0, 19).replace("T", " ");
  const start = sqlDate(new Date(Date.UTC(year, monthNumber - 1, 1) - 7200000));
  const end = sqlDate(new Date(Date.UTC(year, monthNumber, 1) - 7200000));
  const [owners] = await databasePool.execute<RowDataPacket[]>(
    "SELECT o.id,o.full_name,o.surname,o.owner_code,b.name AS branch FROM codeta_owners o JOIN codeta_branches b ON b.id=o.branch_id WHERE o.id=?",
    [ownerId],
  );
  if (!owners[0]) throw new Error("Owner not found.");
  const [vehicles] = await databasePool.execute<RowDataPacket[]>(
    `SELECT v.id,v.number_plate,v.make,v.model,v.seats,COALESCE(r.name,'Unassigned') AS route,
       COUNT(l.id) AS loads,
       COUNT(*) FILTER (WHERE l.direction='outbound') AS outbound,
       COUNT(*) FILTER (WHERE l.direction='inbound') AS inbound
     FROM codeta_vehicles v LEFT JOIN codeta_routes r ON r.id=v.primary_route_id
     LEFT JOIN codeta_loads l ON l.vehicle_id=v.id AND l.recorded_at>=? AND l.recorded_at<?
     WHERE v.owner_id=? GROUP BY v.id,v.number_plate,v.make,v.model,v.seats,r.name ORDER BY v.number_plate`,
    [start, end, ownerId],
  );
  const [ranks] = await databasePool.execute<RowDataPacket[]>(
    `SELECT v.number_plate,r.name AS rank,rt.name AS route,COUNT(*) AS loads
       FROM codeta_loads l JOIN codeta_vehicles v ON v.id=l.vehicle_id
       JOIN codeta_ranks r ON r.id=l.rank_id JOIN codeta_routes rt ON rt.id=l.route_id
      WHERE v.owner_id=? AND l.recorded_at>=? AND l.recorded_at<?
      GROUP BY v.number_plate,r.name,rt.name ORDER BY v.number_plate,r.name`,
    [ownerId, start, end],
  );
  const [issues] = await databasePool.execute<RowDataPacket[]>(
    `SELECT p.id,p.number_plate,p.report_type,p.description,p.severity,p.status,p.recorded_at
       FROM codeta_patrol_reports p JOIN codeta_vehicles v ON v.number_plate=p.number_plate
      WHERE v.owner_id=? AND p.recorded_at>=? AND p.recorded_at<? ORDER BY p.recorded_at DESC`,
    [ownerId, start, end],
  );
  return {
    month,
    owner: {
      name: `${owners[0].full_name} ${owners[0].surname}`.trim(),
      code: String(owners[0].owner_code ?? "Pending"),
      branch: String(owners[0].branch),
    },
    vehicles: vehicles.map((v) => ({
      plate: String(v.number_plate),
      route: String(v.route),
      loads: Number(v.loads),
      outbound: Number(v.outbound),
      inbound: Number(v.inbound),
    })),
    ranks: ranks.map((r) => ({
      plate: String(r.number_plate),
      rank: String(r.rank),
      route: String(r.route),
      loads: Number(r.loads),
    })),
    issues: issues.map((i) => ({
      id: String(i.id),
      plate: String(i.number_plate),
      type: String(i.report_type),
      description: String(i.description),
      severity: String(i.severity),
      status: String(i.status),
      at: String(i.recorded_at),
    })),
  };
}
