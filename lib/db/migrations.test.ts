import { PGlite } from "@electric-sql/pglite";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, describe, expect, it } from "vitest";
import * as schema from "./schema";

// Migrates up to (and including) the migration tagged `tag`, from a copy of the folder
function migrationsUpTo(tag: string): string {
  const folder = mkdtempSync(join(tmpdir(), "migrations-"));
  cpSync("drizzle", folder, { recursive: true });
  const journalPath = join(folder, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  const end = journal.entries.findIndex((e: { tag: string }) => e.tag === tag);
  if (end < 0) throw new Error(`No migration ${tag}`);
  journal.entries = journal.entries.slice(0, end + 1);
  writeFileSync(journalPath, JSON.stringify(journal));
  return folder;
}

const folders: string[] = [];
afterAll(() => folders.forEach((f) => rmSync(f, { recursive: true, force: true })));

describe("0008_gym_no_distance", () => {
  it("clears the distance of gym sessions saved before it, and keeps runs' distances", async () => {
    const db = drizzle(new PGlite(), { schema });
    const before = migrationsUpTo("0007_gym_distance_optional");
    folders.push(before);
    await migrate(db, { migrationsFolder: before });

    await db.execute(sql`insert into plans (id, name, start_date, week_count) values ('p', 'Plan', '2026-12-07', 4)`);
    // Raw SQL, since the schema has columns added by later migrations
    await db.execute(sql`insert into activities (plan_id, id, date, type, run_type, name, distance, intense_distance) values
      ('p', 'old-gym', '2026-12-08', 'gym', null, 'Gym', 0, 0),
      ('p', 'new-gym', '2026-12-09', 'gym', null, 'Gym', null, null),
      ('p', 'run', '2026-12-10', 'run', 'easy', 'Easy', 6, 1)`);

    await migrate(db, { migrationsFolder: "drizzle" });

    const rows = await db
      .select({ id: schema.activities.id, distance: schema.activities.distance, intense: schema.activities.intenseDistance })
      .from(schema.activities)
      .orderBy(schema.activities.id);
    expect(rows).toEqual([
      { id: "new-gym", distance: null, intense: null },
      { id: "old-gym", distance: null, intense: null },
      { id: "run", distance: 6, intense: 1 },
    ]);
  });
});

describe("0009_activity_position", () => {
  it("numbers each plan's existing activities by date, then id", async () => {
    const db = drizzle(new PGlite(), { schema });
    const before = migrationsUpTo("0008_gym_no_distance");
    folders.push(before);
    await migrate(db, { migrationsFolder: before });

    await db.execute(sql`insert into plans (id, name, start_date, week_count) values ('p', 'Plan', '2026-12-07', 4), ('q', 'Other', '2026-12-07', 4)`);
    await db.execute(sql`insert into activities (plan_id, id, date, type, name) values
      ('p', 'b', '2026-12-08', 'gym', 'Gym'),
      ('p', 'a', '2026-12-09', 'gym', 'Gym'),
      ('p', 'c', '2026-12-08', 'gym', 'Gym'),
      ('q', 'z', '2026-12-10', 'gym', 'Gym')`);

    await migrate(db, { migrationsFolder: "drizzle" });

    const rows = await db
      .select({ plan: schema.activities.planId, id: schema.activities.id, position: schema.activities.position })
      .from(schema.activities)
      .orderBy(schema.activities.planId, schema.activities.position);
    expect(rows).toEqual([
      { plan: "p", id: "b", position: 0 },
      { plan: "p", id: "c", position: 1 },
      { plan: "p", id: "a", position: 2 },
      { plan: "q", id: "z", position: 0 },
    ]);
  });
});
