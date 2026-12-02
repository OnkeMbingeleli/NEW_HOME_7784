import { readFile, readdir } from "node:fs/promises";
import { connect } from "./db.mjs";

const directory = new URL("./", import.meta.url);
const files = (await readdir(directory)).filter((name) => /^\d+_.*\.sql$/i.test(name)).sort();
if (!files.length) throw new Error("No CODETA Postgres migrations were found.");

// The Kuwait route timetable is read from the original MySQL seed file so the
// 310 rows are kept in one place.
const seedFile = new URL("../002_route_services_seed.sql", import.meta.url);
const seedText = await readFile(seedFile, "utf8");
const rows = [
  ...seedText.matchAll(
    /SELECT '([^']*)' AS pickup_point, '([^']*)' AS dropoff_point, '([^']*)' AS timetable_number/g,
  ),
];
if (!rows.length) throw new Error("No route services were found in 002_route_services_seed.sql.");

const db = await connect();
try {
  for (const file of files) {
    await db.query(await readFile(new URL(file, directory), "utf8"));
  }
  await db.execute(
    `INSERT INTO codeta_route_services (branch_id, pickup_point, dropoff_point, timetable_number)
     SELECT b.id, t.pickup_point, t.dropoff_point, t.timetable_number
       FROM codeta_branches b
      CROSS JOIN unnest(?::text[], ?::text[], ?::text[])
            AS t(pickup_point, dropoff_point, timetable_number)
      WHERE b.code = 'KWT'
     ON CONFLICT DO NOTHING`,
    [rows.map((r) => r[1]), rows.map((r) => r[2]), rows.map((r) => r[3])],
  );
  console.log(
    `Applied ${files.length} CODETA migration file(s) and ${rows.length} route services to Supabase.`,
  );
} finally {
  await db.end();
}
