import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@/lib/database.server";
import { requireUser, type CodetaUser } from "@/lib/auth.server";
import { databasePool } from "@/lib/supabase.server";

function isStaff(user: CodetaUser) {
  return user.roles.some((role) => ["master_key", "super_admin", "management"].includes(role));
}

async function assertDispatchAssignment(
  user: CodetaUser,
  routeId: string,
  rankId: string,
  branchId?: string,
) {
  if (isStaff(user)) return;
  if (!user.roles.includes("marshal")) throw new Error("Marshal access is required.");
  const [assignments] = await databasePool.execute<RowDataPacket[]>(
    `SELECT a.id FROM codeta_marshal_assignments a
       JOIN codeta_routes r ON r.id=a.route_id AND r.branch_id=a.branch_id
       JOIN codeta_ranks k ON k.id=? AND k.branch_id=a.branch_id
      WHERE a.user_id=? AND a.route_id=? AND a.branch_id=?
        AND (a.rank_id IS NULL OR a.rank_id=?) LIMIT 1`,
    [rankId, user.id, routeId, branchId ?? (await routeBranch(routeId)), rankId],
  );
  if (!assignments.length) throw new Error("You are not assigned to this route and pickup rank.");
}

async function routeBranch(routeId: string) {
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    "SELECT branch_id FROM codeta_routes WHERE id=?",
    [routeId],
  );
  if (!rows[0]) throw new Error("Route not found.");
  return String(rows[0].branch_id);
}

async function queueContext(routeId: string, rankId: string) {
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    `SELECT r.branch_id FROM codeta_routes r
       JOIN codeta_ranks k ON k.id=? AND k.branch_id=r.branch_id
      WHERE r.id=?`,
    [rankId, routeId],
  );
  if (!rows[0]) throw new Error("Choose a valid route and pickup rank.");
  return String(rows[0].branch_id);
}

export async function readDispatchQueue({
  route_id,
  rank_id,
}: {
  route_id: string;
  rank_id: string;
}) {
  const user = await requireUser();
  const branchId = await queueContext(route_id, rank_id);
  await assertDispatchAssignment(user, route_id, rank_id, branchId);
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    `SELECT id,queue_number,number_plate,status,overtaken_count,registered_at
       FROM codeta_dispatch_queue
      WHERE branch_id=? AND route_id=? AND rank_id=?
        AND operating_date=DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+02:00'))
        AND status IN ('waiting','away')
      ORDER BY queue_number ASC`,
    [branchId, route_id, rank_id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    position: Number(row.queue_number),
    number_plate: String(row.number_plate),
    status: String(row.status) as "waiting" | "away",
    overtaken_count: Number(row.overtaken_count),
    registered_at: String(row.registered_at),
  }));
}

export async function registerVehicleInQueue(input: {
  route_id: string;
  rank_id: string;
  number_plate: string;
  vehicle_token: string;
}) {
  const user = await requireUser();
  const branchId = await queueContext(input.route_id, input.rank_id);
  await assertDispatchAssignment(user, input.route_id, input.rank_id, branchId);
  const plate = input.number_plate.trim().toUpperCase();
  if (!/^[A-Z0-9 -]{3,24}$/.test(plate)) throw new Error("Enter a valid vehicle plate.");
  const connection = await databasePool.getConnection();
  const entryId = randomUUID();
  try {
    await connection.beginTransaction();
    await connection.execute("SELECT id FROM codeta_branches WHERE id=? FOR UPDATE", [branchId]);
    const [vehicles] = await connection.execute<RowDataPacket[]>(
      `SELECT v.id,v.primary_route_id,o.status AS owner_status
         FROM codeta_vehicles v JOIN codeta_owners o ON o.id=v.owner_id
        WHERE v.branch_id=? AND v.number_plate=? AND v.qr_token=? AND v.active=TRUE
        FOR UPDATE`,
      [branchId, plate, input.vehicle_token],
    );
    const vehicle = vehicles[0];
    if (!vehicle || vehicle.owner_status !== "approved") {
      throw new Error("Only an active, approved CODETA vehicle can join this queue.");
    }
    if (vehicle.primary_route_id !== input.route_id) {
      throw new Error("This vehicle is not assigned to the selected route.");
    }
    const [existing] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM codeta_dispatch_queue
        WHERE vehicle_id=? AND operating_date=DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+02:00'))
          AND status IN ('waiting','away') LIMIT 1 FOR UPDATE`,
      [vehicle.id],
    );
    if (existing.length) throw new Error("This vehicle is already registered in today's queue.");
    const [positions] = await connection.execute<RowDataPacket[]>(
      `SELECT COALESCE(MAX(queue_number),0)+1 AS next_position
         FROM codeta_dispatch_queue
        WHERE branch_id=? AND route_id=? AND rank_id=?
          AND operating_date=DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+02:00'))`,
      [branchId, input.route_id, input.rank_id],
    );
    await connection.execute(
      `INSERT INTO codeta_dispatch_queue
        (id,branch_id,route_id,rank_id,operating_date,queue_number,vehicle_id,number_plate,registered_by)
       VALUES (?,?,?, ?,DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+02:00')),?,?,?,?)`,
      [
        entryId,
        branchId,
        input.route_id,
        input.rank_id,
        Number(positions[0]?.next_position ?? 1),
        vehicle.id,
        plate,
        user.id,
      ],
    );
    await connection.execute(
      `INSERT INTO codeta_audit_log (actor_id,action,entity_type,entity_id,details)
       VALUES (?,'queue.registered','dispatch_queue',?,?)`,
      [
        user.id,
        entryId,
        JSON.stringify({ number_plate: plate, route_id: input.route_id, rank_id: input.rank_id }),
      ],
    );
    await connection.commit();
    return { id: entryId, position: Number(positions[0]?.next_position ?? 1) };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function updateQueuePresence({ entry_id, away }: { entry_id: string; away: boolean }) {
  const user = await requireUser();
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    const [entries] = await connection.execute<RowDataPacket[]>(
      `SELECT id,branch_id,route_id,rank_id,status FROM codeta_dispatch_queue
        WHERE id=? AND operating_date=DATE(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+02:00'))
        FOR UPDATE`,
      [entry_id],
    );
    const entry = entries[0];
    if (!entry || !["waiting", "away"].includes(String(entry.status))) {
      throw new Error("This queue entry is no longer active.");
    }
    await assertDispatchAssignment(
      user,
      String(entry.route_id),
      String(entry.rank_id),
      String(entry.branch_id),
    );
    const status = away ? "away" : "waiting";
    await connection.execute("UPDATE codeta_dispatch_queue SET status=? WHERE id=?", [
      status,
      entry_id,
    ]);
    await connection.execute(
      `INSERT INTO codeta_audit_log (actor_id,action,entity_type,entity_id,details)
       VALUES (?,?, 'dispatch_queue',?,?)`,
      [
        user.id,
        away ? "queue.marked_away" : "queue.returned",
        entry_id,
        JSON.stringify({ status }),
      ],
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

export async function createLongDistancePass(input: {
  paper_number: string;
  number_plate: string;
}) {
  const user = await requireUser();
  if (
    !user.roles.some((role) =>
      ["route_office", "management", "super_admin", "master_key"].includes(role),
    )
  ) {
    throw new Error("Route-office access is required to record passenger papers.");
  }
  const paperNumber = input.paper_number.trim().toUpperCase();
  const plate = input.number_plate.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,64}$/.test(paperNumber)) throw new Error("Enter a valid paper number.");
  if (!/^[A-Z0-9 -]{3,24}$/.test(plate)) throw new Error("Enter a valid vehicle plate.");
  const [vehicles] = await databasePool.execute<RowDataPacket[]>(
    `SELECT v.id FROM codeta_vehicles v
       JOIN codeta_owners o ON o.id=v.owner_id AND o.status='approved'
      WHERE v.number_plate=? LIMIT 1`,
    [plate],
  );
  const associationVehicleId = vehicles[0]?.id ?? null;
  const passId = randomUUID();
  const connection = await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO codeta_long_distance_passes
        (id,paper_number,number_plate,association_vehicle_id,association_member,sold_by)
       VALUES (?,?,?,?,?,?)`,
      [passId, paperNumber, plate, associationVehicleId, Boolean(associationVehicleId), user.id],
    );
    await connection.execute(
      `INSERT INTO codeta_audit_log (actor_id,action,entity_type,entity_id,details)
       VALUES (?,'long_distance.pass_sold','long_distance_pass',?,?)`,
      [
        user.id,
        passId,
        JSON.stringify({
          paper_number: paperNumber,
          number_plate: plate,
          association_member: Boolean(associationVehicleId),
        }),
      ],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return { id: passId, association_member: Boolean(associationVehicleId) };
}

export async function inspectLongDistancePass(
  input: { number_plate: string } | { pass_id: string },
) {
  const user = await requireUser();
  if (
    !user.roles.some((role) =>
      [
        "scanner",
        "marshal",
        "patroller",
        "route_office",
        "management",
        "super_admin",
        "master_key",
      ].includes(role),
    )
  ) {
    throw new Error("Scanner or patroller access is required.");
  }
  if ("pass_id" in input) {
    const [passes] = await databasePool.execute<RowDataPacket[]>(
      `SELECT number_plate,paper_number,association_member,sold_at
         FROM codeta_long_distance_passes
        WHERE id=? AND active=TRUE LIMIT 1`,
      [input.pass_id],
    );
    const pass = passes[0];
    if (!pass) throw new Error("This passenger-paper QR is not active or is not registered.");
    return {
      number_plate: String(pass.number_plate),
      association_member: Boolean(pass.association_member),
      has_pass: true,
      pass: {
        paper_number: String(pass.paper_number),
        association_member: Boolean(pass.association_member),
        sold_at: String(pass.sold_at),
      },
    };
  }
  const plate = input.number_plate.trim().toUpperCase();
  if (!/^[A-Z0-9 -]{3,24}$/.test(plate)) throw new Error("Enter a valid vehicle plate.");
  const [vehicles] = await databasePool.execute<RowDataPacket[]>(
    `SELECT v.id FROM codeta_vehicles v
       JOIN codeta_owners o ON o.id=v.owner_id AND o.status='approved'
      WHERE v.number_plate=? LIMIT 1`,
    [plate],
  );
  const [passes] = await databasePool.execute<RowDataPacket[]>(
    `SELECT paper_number,association_member,sold_at
       FROM codeta_long_distance_passes
      WHERE number_plate=? AND active=TRUE
      ORDER BY sold_at DESC LIMIT 1`,
    [plate],
  );
  const pass = passes[0];
  return {
    number_plate: plate,
    association_member: Boolean(vehicles[0]),
    has_pass: Boolean(pass),
    pass: pass
      ? {
          paper_number: String(pass.paper_number),
          association_member: Boolean(pass.association_member),
          sold_at: String(pass.sold_at),
        }
      : null,
  };
}

export async function readLongDistancePasses() {
  const user = await requireUser();
  if (
    !user.roles.some((role) =>
      ["route_office", "management", "super_admin", "master_key"].includes(role),
    )
  ) {
    throw new Error("Route-office access is required to view passenger-paper records.");
  }
  const [rows] = await databasePool.execute<RowDataPacket[]>(
    `SELECT id,paper_number,number_plate,association_member,active,sold_at
       FROM codeta_long_distance_passes
      ORDER BY sold_at DESC LIMIT 100`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    paper_number: String(row.paper_number),
    number_plate: String(row.number_plate),
    association_member: Boolean(row.association_member),
    active: Boolean(row.active),
    sold_at: String(row.sold_at),
  }));
}
