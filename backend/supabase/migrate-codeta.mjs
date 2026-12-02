import { readFile, readdir } from "node:fs/promises";
import { connect } from "./db.mjs";

const directory = new URL("./migrations/", import.meta.url);
const files = (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/i.test(name)).sort();
if (!files.length) throw new Error("No CODETA Postgres migrations were found.");

const db = await connect();
try {
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.codeta_schema_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  for (const file of files) {
    const [existing] = await db.execute(
      "SELECT filename FROM public.codeta_schema_migrations WHERE filename = ?",
      [file],
    );
    if (existing.length) continue;

    await db.beginTransaction();
    try {
      await db.query(await readFile(new URL(file, directory), "utf8"));
      await db.execute("INSERT INTO public.codeta_schema_migrations (filename) VALUES (?)", [file]);
      await db.commit();
      console.log(`Applied ${file}.`);
    } catch (error) {
      await db.rollback();
      throw error;
    }
  }
  console.log("CODETA Supabase migrations are up to date.");
} finally {
  await db.end();
}
