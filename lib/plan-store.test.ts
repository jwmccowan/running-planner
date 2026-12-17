import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db";
import * as schema from "./db/schema";
import type { Batch, Change } from "./plan-changes";
import {
  applyChanges,
  claimUnownedPlans,
  countOwnedPlans,
  createPlan,
  deleteAccount,
  deletePlan,
  findUserIdByEmail,
  importPlan,
  listPlans,
  loadPlan,
  loadPlanIfNewer,
  PlanConflictError,
  PlanForbiddenError,
  PlanLimitError,
  PlanNotFoundError,
  savePlan,
} from "./plan-store";
import type { Activity, Plan, Run } from "./types";

let db: Db;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "drizzle" });
  db = pglite;
});

const ALICE = "alice";
const BOB = "bob";

beforeEach(async () => {
  await db.execute(sql`truncate plans, "user" cascade`);
  await db.insert(schema.user).values([
    { id: ALICE, name: "Alice", email: "Alice@Example.com" },
    { id: BOB, name: "Bob", email: "bob@example.com" },
  ]);
  process.env.MAX_PLANS_PER_USER = "2";
});

const run = (id: string, date: string, distance: number, extra: Partial<Run> = {}): Run => ({
  id,
  name: "Run",
  date,
  distance,
  intenseDistance: 0,
  type: "run",
  runType: "easy",
  ...extra,
});

const gym = (id: string, date: string): Activity => ({ id, name: "Gym", date, type: "gym" });

const fields = { name: "Spring build", startDate: "2026-12-07", weekCount: 8 };

// The plan without your role, for tests about what was saved
const planOf = async (id: string, userId: string) => (await loadPlan(db, id, userId))?.plan ?? null;

describe("createPlan / loadPlan", () => {
  it("creates an empty plan with a UUID at version 1", async () => {
    const created = await createPlan(db, fields, ALICE);
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(created).toMatchObject({ ...fields, version: 1, activities: [], priorWeeklyDistances: [], priorLongestRun: null, blockStarts: [] });
    expect(await planOf(created.id, ALICE)).toEqual(created);
  });

  it("loads a plan only if it's been saved since a version, and only for its members", async () => {
    const created = await createPlan(db, fields, ALICE);
    expect(await loadPlanIfNewer(db, created.id, ALICE, 1)).toBeNull();
    await savePlan(db, { ...created, name: "Renamed" }, ALICE);
    expect(await loadPlanIfNewer(db, created.id, ALICE, 1)).toMatchObject({ name: "Renamed", version: 2 });
    expect(await loadPlanIfNewer(db, created.id, ALICE, 2)).toBeNull();
    expect(await loadPlanIfNewer(db, created.id, BOB, 1)).toBeNull();
  });

  it("returns null for a missing plan", async () => {
    expect(await planOf("nope", ALICE)).toBeNull();
  });

  it("rejects a start date that isn't a Monday", async () => {
    await expect(createPlan(db, { ...fields, startDate: "2026-12-08" }, ALICE)).rejects.toThrow();
  });

  it("rejects a negative prior longest run", async () => {
    const created = await createPlan(db, fields, ALICE);
    await expect(savePlan(db, { ...created, priorLongestRun: -1 }, ALICE)).rejects.toThrow();
  });
});

describe("savePlan", () => {
  it("round-trips every field, including run types, gym, status and notes", async () => {
    const created = await createPlan(db, fields, ALICE);
    const edited: Plan = {
      ...created,
      name: "Renamed",
      weekCount: 10,
      priorWeeklyDistances: [30, 32.5, 35, 28],
      priorLongestRun: 18.5,
      blockStarts: ["2026-12-21", "2027-01-18"],
      activities: [
        run("a", "2026-12-08", 6, { notes: "Hilly route\nwith Sam" }),
        run("b", "2026-12-10", 10, {
          runType: "workout",
          intenseDistance: 4.5,
          status: "completed",
          actual: { distance: 9, intenseDistance: 4 },
        }),
        run("c", "2026-12-13", 16, { runType: "long", status: "missed" }),
        gym("d", "2026-12-09"),
      ],
    };
    const version = await savePlan(db, edited, ALICE);
    expect(version).toBe(2);
    const loaded = await planOf(created.id, ALICE);
    expect(loaded).toEqual({
      ...edited,
      version: 2,
      activities: [...edited.activities].sort((x, y) => x.date.localeCompare(y.date)),
    });
  });

  it("records a done run without a distance run as run to plan, and drops it from anything else", async () => {
    const created = await createPlan(db, fields, ALICE);
    await savePlan(
      db,
      {
        ...created,
        activities: [
          run("a", "2026-12-08", 6, { intenseDistance: 1, status: "completed" }),
          run("b", "2026-12-09", 8, { status: "missed", actual: { distance: 3, intenseDistance: 0 } }),
        ],
      },
      ALICE
    );
    expect((await planOf(created.id, ALICE))?.activities).toEqual([
      run("a", "2026-12-08", 6, { intenseDistance: 1, status: "completed", actual: { distance: 6, intenseDistance: 1 } }),
      run("b", "2026-12-09", 8, { status: "missed" }),
    ]);
  });

  it("saves gym sessions with no distance", async () => {
    const created = await createPlan(db, fields, ALICE);
    await savePlan(db, { ...created, activities: [gym("new", "2026-12-08")] }, ALICE);

    const rows = await db.select().from(schema.activities).where(eq(schema.activities.id, "new"));
    expect(rows[0]).toMatchObject({ distance: null, intenseDistance: null });
    expect((await planOf(created.id, ALICE))?.activities).toEqual([gym("new", "2026-12-08")]);
  });

  it("refuses a gym session with a distance, and a run without one, in the database", async () => {
    const created = await createPlan(db, fields, ALICE);
    const row = { planId: created.id, date: "2026-12-08", name: "x" };
    const insert = (values: Omit<typeof schema.activities.$inferInsert, keyof typeof row>) =>
      db.insert(schema.activities).values({ ...row, ...values });

    await expect(insert({ id: "a", type: "gym", distance: 0, intenseDistance: 0 })).rejects.toThrow();
    await expect(insert({ id: "b", type: "run", runType: "easy" })).rejects.toThrow();
    await expect(insert({ id: "c", type: "run", runType: "easy", distance: 6 })).rejects.toThrow();
    await expect(insert({ id: "d", type: "run", runType: "easy", distance: 6, intenseDistance: 0 })).resolves.not.toThrow();
  });

  it("keeps the order of activities on the same day", async () => {
    const created = await createPlan(db, fields, ALICE);
    const sameDay = [run("z", "2026-12-08", 6), gym("m", "2026-12-08"), run("a", "2026-12-08", 3)];
    const v2 = await savePlan(db, { ...created, activities: [run("later", "2026-12-09", 5), ...sameDay] }, ALICE);
    expect((await planOf(created.id, ALICE))?.activities.map((a) => a.id)).toEqual(["z", "m", "a", "later"]);

    const reordered = [sameDay[2], sameDay[0], sameDay[1]];
    await savePlan(db, { ...created, version: v2, activities: reordered }, ALICE);
    expect((await planOf(created.id, ALICE))?.activities.map((a) => a.id)).toEqual(["a", "z", "m"]);
  });

  it("replaces activities on each save", async () => {
    const created = await createPlan(db, fields, ALICE);
    const v2 = await savePlan(db, { ...created, activities: [run("a", "2026-12-08", 6), run("b", "2026-12-09", 8)] }, ALICE);
    await savePlan(db, { ...created, version: v2, activities: [run("b", "2026-12-09", 9)] }, ALICE);
    expect((await planOf(created.id, ALICE))?.activities).toEqual([run("b", "2026-12-09", 9)]);
  });

  it("rejects a save from a stale version and keeps the newer data", async () => {
    const created = await createPlan(db, fields, ALICE);
    await savePlan(db, { ...created, name: "From tab A" }, ALICE);
    await expect(savePlan(db, { ...created, name: "From stale tab B" }, ALICE)).rejects.toThrow(PlanConflictError);
    expect((await planOf(created.id, ALICE))?.name).toBe("From tab A");
  });

  it("rejects saving a plan that doesn't exist", async () => {
    const created = await createPlan(db, fields, ALICE);
    await expect(savePlan(db, { ...created, id: "missing" }, ALICE)).rejects.toThrow(PlanNotFoundError);
  });

  it("rolls back the whole save if an activity is invalid", async () => {
    const created = await createPlan(db, fields, ALICE);
    const v2 = await savePlan(db, { ...created, activities: [run("a", "2026-12-08", 6)] }, ALICE);
    const invalid = run("x", "2026-12-08", 5, { intenseDistance: 9 });
    await expect(savePlan(db, { ...created, version: v2, name: "Bad", activities: [invalid] }, ALICE)).rejects.toThrow();
    const loaded = await planOf(created.id, ALICE);
    expect(loaded).toMatchObject({ name: "Spring build", version: 2, activities: [run("a", "2026-12-08", 6)] });
  });
});

describe("applyChanges", () => {
  const batch = (batchId: string, ...changes: Change[]): Batch => ({ batchId, label: `Batch ${batchId}`, changes });
  const add = (activity: Activity): Change => ({ kind: "activity.add", activity });
  const setDistance = (id: string, from: number, to: number): Change => ({
    kind: "activity.update",
    id,
    before: { distance: from },
    after: { distance: to },
  });

  // A plan with runs a (Tue) and b (Thu), at version 2
  const seeded = async () => {
    const created = await createPlan(db, fields, ALICE);
    await savePlan(db, { ...created, activities: [run("a", "2026-12-08", 6), run("b", "2026-12-10", 8)] }, ALICE);
    await db.insert(schema.planMembers).values({ planId: created.id, userId: BOB, role: "editor" });
    return created.id;
  };

  const historyOf = (planId: string) =>
    db
      .select({ version: schema.planChanges.version, batchId: schema.planChanges.batchId, label: schema.planChanges.label, userId: schema.planChanges.userId })
      .from(schema.planChanges)
      .where(eq(schema.planChanges.planId, planId))
      .orderBy(schema.planChanges.version);

  it("applies a batch, bumps the version and writes it to the history", async () => {
    const id = await seeded();
    const result = await applyChanges(db, id, ALICE, 2, [batch("b1", setDistance("a", 6, 7), add(gym("g", "2026-12-09")))]);
    expect(result).toEqual({ version: 3, others: [], rejected: [] });
    const plan = await planOf(id, ALICE);
    expect(plan?.version).toBe(3);
    expect(plan?.activities).toEqual([run("a", "2026-12-08", 7), gym("g", "2026-12-09"), run("b", "2026-12-10", 8)]);
    expect(await historyOf(id)).toEqual([{ version: 3, batchId: "b1", label: "Batch b1", userId: ALICE }]);
  });

  it("keeps both people's edits to different things, and tells the later sender about the other's", async () => {
    const id = await seeded();
    await applyChanges(db, id, ALICE, 2, [batch("alice", setDistance("a", 6, 7))]);
    const result = await applyChanges(db, id, BOB, 2, [batch("bob", setDistance("b", 8, 9))]);
    expect(result.version).toBe(4);
    expect(result.rejected).toEqual([]);
    expect(result.others).toEqual([
      { batchId: "alice", label: "Batch alice", changes: [setDistance("a", 6, 7)], version: 3, userId: ALICE },
    ]);
    expect((await planOf(id, ALICE))?.activities.map((a) => a.type === "run" && a.distance)).toEqual([7, 9]);
  });

  it("rejects a batch that no longer fits, and the batches after it, but keeps the ones before", async () => {
    const id = await seeded();
    await applyChanges(db, id, ALICE, 2, [batch("alice", setDistance("a", 6, 7))]);
    const result = await applyChanges(db, id, BOB, 2, [
      batch("first", setDistance("b", 8, 9)),
      batch("clash", setDistance("a", 6, 10)),
      batch("after", add(gym("g", "2026-12-09"))),
    ]);
    expect(result.version).toBe(4);
    expect(result.rejected).toEqual([
      { batchId: "clash", reason: "the activity was changed elsewhere" },
      { batchId: "after", reason: "an earlier change wasn't saved" },
    ]);
    expect((await planOf(id, ALICE))?.activities).toEqual([run("a", "2026-12-08", 7), run("b", "2026-12-10", 9)]);
    expect((await historyOf(id)).map((h) => h.batchId)).toEqual(["alice", "first"]);
  });

  it("doesn't apply a retried batch twice", async () => {
    const id = await seeded();
    const b = batch("once", add(gym("g", "2026-12-09")));
    await applyChanges(db, id, ALICE, 2, [b]);
    const retried = await applyChanges(db, id, ALICE, 2, [b]);
    expect(retried).toEqual({ version: 3, others: [], rejected: [] });
    expect(await historyOf(id)).toHaveLength(1);
  });

  it("puts added and moved activities last on their day", async () => {
    const id = await seeded();
    await applyChanges(db, id, ALICE, 2, [
      batch("add", add(run("c", "2026-12-08", 5))),
      batch("move", { kind: "activity.update", id: "b", before: { date: "2026-12-10" }, after: { date: "2026-12-08" } }),
    ]);
    expect((await planOf(id, ALICE))?.activities.map((a) => a.id)).toEqual(["a", "c", "b"]);
  });

  it("changes the plan's own fields and removes activities", async () => {
    const id = await seeded();
    await applyChanges(db, id, ALICE, 2, [
      batch(
        "b1",
        { kind: "activity.remove", activity: run("b", "2026-12-10", 8) },
        { kind: "plan.update", before: { name: "Spring build", blockStarts: [] }, after: { name: "Renamed", blockStarts: ["2026-12-21"] } }
      ),
    ]);
    expect(await planOf(id, ALICE)).toMatchObject({ name: "Renamed", blockStarts: ["2026-12-21"], activities: [run("a", "2026-12-08", 6)] });
  });

  it("records a run marked done as run to plan", async () => {
    const id = await seeded();
    await applyChanges(db, id, ALICE, 2, [
      batch("done", { kind: "activity.update", id: "a", before: { status: null }, after: { status: "completed" } }),
    ]);
    expect((await planOf(id, ALICE))?.activities[0]).toEqual(
      run("a", "2026-12-08", 6, { status: "completed", actual: { distance: 6, intenseDistance: 0 } })
    );
  });

  it("rejects a batch that breaks the plan's rules", async () => {
    const id = await seeded();
    const result = await applyChanges(db, id, ALICE, 2, [batch("far", add(run("c", "2027-06-01", 5)))]);
    expect(result).toMatchObject({ version: 2, rejected: [{ batchId: "far", reason: "Activity on 2027-06-01 is outside the plan" }] });
  });

  it("refuses viewers as forbidden, and non-members as not found", async () => {
    const id = await seeded();
    await db.update(schema.planMembers).set({ role: "viewer" }).where(sql`user_id = ${BOB}`);
    await expect(applyChanges(db, id, BOB, 2, [batch("b1", setDistance("a", 6, 7))])).rejects.toThrow(PlanForbiddenError);
    await expect(applyChanges(db, id, "stranger", 2, [batch("b1", setDistance("a", 6, 7))])).rejects.toThrow(PlanNotFoundError);
    expect((await planOf(id, ALICE))?.version).toBe(2);
  });

  it("keeps a deleted user's changes in the history of a plan they were on", async () => {
    const id = await seeded();
    await applyChanges(db, id, BOB, 2, [batch("bob", setDistance("a", 6, 7))]);
    await db.delete(schema.user).where(sql`id = ${BOB}`);
    expect(await historyOf(id)).toEqual([{ version: 3, batchId: "bob", label: "Batch bob", userId: BOB }]);
  });
});

describe("listPlans", () => {
  it("lists every plan with its own activities", async () => {
    const a = await createPlan(db, fields, ALICE);
    const b = await createPlan(db, { ...fields, name: "Other" }, ALICE);
    await savePlan(db, { ...a, activities: [run("1", "2026-12-08", 5)] }, ALICE);
    await savePlan(db, { ...b, activities: [run("1", "2026-12-08", 7), run("2", "2026-12-09", 3)] }, ALICE);
    const listed = new Map((await listPlans(db, ALICE)).map((p) => [p.id, p.activities.length]));
    expect(listed).toEqual(new Map([[a.id, 1], [b.id, 2]]));
  });
});

describe("importPlan", () => {
  const file: Omit<Plan, "version"> = {
    id: "3",
    name: "2027 Summer build",
    startDate: "2026-11-23",
    weekCount: 18,
    priorWeeklyDistances: [47.5, 47.5, 32.5, 40.1],
    priorLongestRun: 21.1,
    blockStarts: ["2026-12-07"],
    activities: [run("1", "2026-11-24", 6), gym("2", "2026-11-23")],
  };

  it("keeps the plan's existing ID, unowned until claimed", async () => {
    expect(await importPlan(db, file)).toBe(true);
    expect(await planOf("3", ALICE)).toBeNull();
    expect(await claimUnownedPlans(db, ALICE)).toEqual(["3"]);
    expect(await planOf("3", ALICE)).toMatchObject({ id: "3", version: 1, name: "2027 Summer build" });
  });

  it("skips a plan that's already imported", async () => {
    await importPlan(db, file);
    expect(await importPlan(db, { ...file, name: "Changed" })).toBe(false);
    await claimUnownedPlans(db, ALICE);
    expect((await planOf("3", ALICE))?.name).toBe("2027 Summer build");
  });
});

describe("membership", () => {
  it("lists and loads only plans you're a member of", async () => {
    const mine = await createPlan(db, fields, ALICE);
    const theirs = await createPlan(db, { ...fields, name: "Bob's" }, BOB);
    expect((await listPlans(db, ALICE)).map((p) => p.id)).toEqual([mine.id]);
    expect((await listPlans(db, BOB)).map((p) => p.id)).toEqual([theirs.id]);
    expect(await planOf(theirs.id, ALICE)).toBeNull();
  });

  it("refuses to save someone else's plan and leaves it unchanged", async () => {
    const theirs = await createPlan(db, fields, BOB);
    await expect(savePlan(db, { ...theirs, name: "Hijacked" }, ALICE)).rejects.toThrow(PlanNotFoundError);
    expect((await planOf(theirs.id, BOB))?.name).toBe("Spring build");
  });

  it("refuses to save an unowned plan, so saving can't claim it", async () => {
    await importPlan(db, { ...fields, id: "orphan", priorWeeklyDistances: [], priorLongestRun: null, blockStarts: [], activities: [] });
    await expect(
      savePlan(db, { ...fields, id: "orphan", priorWeeklyDistances: [], priorLongestRun: null, blockStarts: [], activities: [], version: 1 }, ALICE)
    ).rejects.toThrow(PlanNotFoundError);
  });

  it("lets an editor save but not a viewer, who is forbidden rather than not found", async () => {
    const plan = await createPlan(db, fields, ALICE);
    await db.insert(schema.planMembers).values({ planId: plan.id, userId: BOB, role: "viewer" });
    await expect(savePlan(db, { ...plan, name: "By viewer" }, BOB)).rejects.toThrow(PlanForbiddenError);
    expect((await planOf(plan.id, ALICE))?.name).toBe("Spring build");
    await db.update(schema.planMembers).set({ role: "editor" }).where(sql`user_id = ${BOB}`);
    await expect(savePlan(db, { ...plan, name: "By editor" }, BOB)).resolves.toBe(2);
  });

  it("loads a plan with your role in it", async () => {
    const plan = await createPlan(db, fields, ALICE);
    await db.insert(schema.planMembers).values({ planId: plan.id, userId: BOB, role: "viewer" });
    expect(await loadPlan(db, plan.id, ALICE)).toEqual({ plan, role: "owner" });
    expect(await loadPlan(db, plan.id, BOB)).toEqual({ plan, role: "viewer" });
    expect(await loadPlan(db, plan.id, "stranger")).toBeNull();
  });

  it("deleting a user removes their memberships", async () => {
    const plan = await createPlan(db, fields, BOB);
    await db.delete(schema.user).where(sql`id = ${BOB}`);
    expect(await planOf(plan.id, BOB)).toBeNull();
  });
});

describe("plan limit", () => {
  it("counts only plans you own", async () => {
    const plan = await createPlan(db, fields, BOB);
    await db.insert(schema.planMembers).values({ planId: plan.id, userId: ALICE, role: "editor" });
    expect(await countOwnedPlans(db, ALICE)).toBe(0);
    expect(await countOwnedPlans(db, BOB)).toBe(1);
  });

  it("doesn't let creates at the same moment get past the limit together", async () => {
    await createPlan(db, fields, ALICE);
    const results = await Promise.allSettled([createPlan(db, fields, ALICE), createPlan(db, fields, ALICE)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected").map((r) => (r as PromiseRejectedResult).reason)).toEqual([
      expect.any(PlanLimitError),
    ]);
    expect(await countOwnedPlans(db, ALICE)).toBe(2);
  });

  it("stops you creating more than MAX_PLANS_PER_USER plans", async () => {
    await createPlan(db, fields, ALICE);
    await createPlan(db, fields, ALICE);
    await expect(createPlan(db, fields, ALICE)).rejects.toThrow(PlanLimitError);
    await expect(createPlan(db, fields, BOB)).resolves.toBeDefined();
  });

  it("doesn't stop claiming plans beyond the limit", async () => {
    for (const id of ["a", "b", "c"]) {
      await importPlan(db, { ...fields, id, priorWeeklyDistances: [], priorLongestRun: null, blockStarts: [], activities: [] });
    }
    expect((await claimUnownedPlans(db, ALICE)).sort()).toEqual(["a", "b", "c"]);
    expect(await countOwnedPlans(db, ALICE)).toBe(3);
  });
});

describe("claimUnownedPlans", () => {
  const imported = (id: string) => ({ ...fields, id, priorWeeklyDistances: [], priorLongestRun: null, blockStarts: [], activities: [] });

  it("claims only the listed plans when given IDs", async () => {
    await importPlan(db, imported("x"));
    await importPlan(db, imported("y"));
    expect(await claimUnownedPlans(db, ALICE, ["x"])).toEqual(["x"]);
    expect(await claimUnownedPlans(db, BOB)).toEqual(["y"]);
  });

  it("never takes a plan that already has an owner", async () => {
    const plan = await createPlan(db, fields, BOB);
    expect(await claimUnownedPlans(db, ALICE, [plan.id])).toEqual([]);
    expect(await planOf(plan.id, ALICE)).toBeNull();
  });
});

describe("findUserIdByEmail", () => {
  it("matches emails case-insensitively", async () => {
    expect(await findUserIdByEmail(db, "alice@example.com")).toBe(ALICE);
    expect(await findUserIdByEmail(db, "nobody@example.com")).toBeNull();
  });
});

describe("deletePlan", () => {
  it("lets the owner delete a plan, with its activities and memberships", async () => {
    const plan = await createPlan(db, fields, ALICE);
    await savePlan(db, { ...plan, activities: [run("a", "2026-12-08", 6)] }, ALICE);
    await db.insert(schema.planMembers).values({ planId: plan.id, userId: BOB, role: "editor" });

    await deletePlan(db, plan.id, ALICE);

    expect(await planOf(plan.id, ALICE)).toBeNull();
    expect(await planOf(plan.id, BOB)).toBeNull();
    expect((await db.select().from(schema.activities)).length).toBe(0);
    expect((await db.select().from(schema.planMembers)).length).toBe(0);
  });

  it("refuses editors, viewers and strangers, and leaves the plan alone", async () => {
    const plan = await createPlan(db, fields, ALICE);
    await db.insert(schema.planMembers).values({ planId: plan.id, userId: BOB, role: "editor" });
    await expect(deletePlan(db, plan.id, BOB)).rejects.toThrow(PlanForbiddenError);
    await db.update(schema.planMembers).set({ role: "viewer" }).where(sql`user_id = ${BOB}`);
    await expect(deletePlan(db, plan.id, BOB)).rejects.toThrow(PlanForbiddenError);
    await expect(deletePlan(db, plan.id, "stranger")).rejects.toThrow(PlanNotFoundError);
    expect(await planOf(plan.id, ALICE)).not.toBeNull();
  });

  it("frees a slot under the plan limit", async () => {
    await createPlan(db, fields, ALICE);
    const second = await createPlan(db, fields, ALICE);
    await expect(createPlan(db, fields, ALICE)).rejects.toThrow(PlanLimitError);
    await deletePlan(db, second.id, ALICE);
    await expect(createPlan(db, fields, ALICE)).resolves.toBeDefined();
  });

  it("reports a missing plan as not found", async () => {
    await expect(deletePlan(db, "missing", ALICE)).rejects.toThrow(PlanNotFoundError);
  });
});

describe("deleteAccount", () => {
  it("deletes the user, their sessions, linked accounts and owned plans", async () => {
    const mine = await createPlan(db, fields, ALICE);
    await savePlan(db, { ...mine, activities: [run("a", "2026-12-08", 6)] }, ALICE);
    const expires = new Date(Date.now() + 86_400_000);
    await db.insert(schema.session).values({ id: "s1", token: "t1", userId: ALICE, expiresAt: expires });
    await db.insert(schema.account).values({ id: "acc1", accountId: "google-1", providerId: "google", userId: ALICE });

    expect(await deleteAccount(db, ALICE)).toBe(1);

    expect(await db.select().from(schema.user).where(sql`id = ${ALICE}`)).toEqual([]);
    expect(await db.select().from(schema.session)).toEqual([]);
    expect(await db.select().from(schema.account)).toEqual([]);
    expect(await db.select().from(schema.plans)).toEqual([]);
    expect(await db.select().from(schema.activities)).toEqual([]);
  });

  it("leaves other people's plans, and only removes the user's membership of them", async () => {
    const bobs = await createPlan(db, fields, BOB);
    await db.insert(schema.planMembers).values({ planId: bobs.id, userId: ALICE, role: "editor" });

    expect(await deleteAccount(db, ALICE)).toBe(0);

    expect(await planOf(bobs.id, BOB)).not.toBeNull();
    expect(await db.select().from(schema.planMembers)).toEqual([
      expect.objectContaining({ planId: bobs.id, userId: BOB, role: "owner" }),
    ]);
  });

  it("does nothing to other users", async () => {
    await createPlan(db, fields, BOB);
    await deleteAccount(db, ALICE);
    expect((await listPlans(db, BOB)).length).toBe(1);
    expect(await findUserIdByEmail(db, "bob@example.com")).toBe(BOB);
  });
});
