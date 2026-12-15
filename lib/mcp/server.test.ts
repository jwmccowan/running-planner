import { PGlite } from "@electric-sql/pglite";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import * as schema from "../db/schema";
import { createPlan, loadPlan, savePlan } from "../plan-store";
import type { Activity } from "../types";
import type { PlanSummary } from "../plan-summary";
import { createMcpServer, formatPlanList } from "./server";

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
    { id: ALICE, name: "Alice", email: "alice@example.com" },
    { id: BOB, name: "Bob", email: "bob@example.com" },
  ]);
});

// A 2025-era JSON-RPC call over HTTP, the way the Inspector sends it
async function call(userId: string, method: string, params: object = {}, database: Db = db) {
  const response = await createMcpHandler(() => createMcpServer(database, userId)).fetch(
    new Request("http://localhost/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    })
  );
  const body = await response.text();
  const json = body.startsWith("{") ? body : body.split("\n").find((line) => line.startsWith("data: "))!.slice(6);
  return JSON.parse(json).result;
}

describe("list_plans", () => {
  it("lists only the caller's plans", async () => {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 8 }, ALICE);
    await createPlan(db, { name: "Bob's plan", startDate: "2026-12-07", weekCount: 4 }, BOB);

    const result = await call(ALICE, "tools/call", { name: "list_plans", arguments: {} });

    expect(result.content).toEqual([
      { type: "text", text: expect.stringContaining(`Spring build (id: ${plan.id}): 2026-12-07 to 2027-01-31`) },
    ]);
    expect(JSON.stringify(result.content)).not.toContain("Bob's plan");
  });

});

describe("tools/list", () => {
  it("lists the read-only tools, then the edit tools", async () => {
    const { tools } = await call(ALICE, "tools/list");
    type Tool = { name: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } };
    expect(tools.map((t: Tool) => [t.name, t.annotations?.readOnlyHint, t.annotations?.destructiveHint])).toEqual([
      ["list_plans", true, undefined],
      ["get_plan", true, undefined],
      ["add_activity", false, false],
      ["update_activity", false, true],
      ["move_activity", false, false],
      ["delete_activity", false, true],
    ]);
  });
});

describe("get_plan", () => {
  it("shows the caller's plan, limited to the requested weeks", async () => {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 8 }, ALICE);

    const result = await call(ALICE, "tools/call", {
      name: "get_plan",
      arguments: { planId: plan.id, from: "2026-12-14", to: "2026-12-20" },
    });

    const text = result.content[0].text;
    expect(text).toContain(`Spring build (id: ${plan.id}): 2026-12-07 to 2027-01-31, 8 weeks`);
    expect(text).toContain("Week 2 (2026-12-14 to 2026-12-20):");
    expect(text).not.toContain("Week 1 ");
    expect(text).not.toContain("Week 3 ");
  });

  it("treats someone else's plan as not found", async () => {
    const plan = await createPlan(db, { name: "Bob's plan", startDate: "2026-12-07", weekCount: 4 }, BOB);

    const result = await call(ALICE, "tools/call", { name: "get_plan", arguments: { planId: plan.id } });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(`No plan with id ${plan.id}. Use list_plans to see the user's plans.`);
  });

  it("rejects dates that aren't YYYY-MM-DD", async () => {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 8 }, ALICE);
    const result = await call(ALICE, "tools/call", { name: "get_plan", arguments: { planId: plan.id, from: "next week" } });
    expect(result.isError).toBe(true);
  });
});

describe("activity edit tools", () => {
  const easy: Activity = {
    id: "easy-1",
    name: "Easy run",
    date: "2026-12-08",
    distance: 6,
    intenseDistance: 0,
    type: "run",
    runType: "easy",
  };

  // Alice's 4-week plan from Monday 2026-12-07, with an easy run on the Tuesday
  async function alicesPlan(activities: Activity[] = [easy]) {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 4 }, ALICE);
    await savePlan(db, { ...plan, activities }, ALICE);
    return plan.id;
  }

  const edit = (name: string, args: object, userId = ALICE) =>
    call(userId, "tools/call", { name, arguments: args });
  const saved = async (planId: string) => (await loadPlan(db, planId, ALICE))!.plan;

  describe("add_activity", () => {
    it("saves the activity and shows its week's new stats", async () => {
      const planId = await alicesPlan();
      const result = await edit("add_activity", {
        planId,
        date: "2026-12-10",
        type: "workout",
        distance: 10,
        intenseDistance: 4,
        name: "5x1km",
      });

      expect(result.isError).toBeUndefined();
      const plan = await saved(planId);
      expect(plan.version).toBe(3);
      const added = plan.activities.find((a) => a.name === "5x1km")!;
      expect(added).toMatchObject({ date: "2026-12-10", distance: 10, intenseDistance: 4, type: "run", runType: "workout" });
      expect(added.status).toBeUndefined();

      const text: string = result.content[0].text;
      expect(text).toMatch(new RegExp(`^Added 5x1km \\(id: ${added.id}\\) on 2026-12-10\\.\n\nWeek 1 `));
      expect(text).toContain("- Distance: 16 km.");
      expect(text).toContain(`Thu 2026-12-10: 5x1km (id: ${added.id}), 10 km (4 km intense), workout`);
      expect(text).not.toContain("Week 2 ");
    });

    it("saves notes", async () => {
      const planId = await alicesPlan([]);
      const result = await edit("add_activity", {
        planId,
        date: "2026-12-10",
        type: "workout",
        distance: 10,
        intenseDistance: 6,
        notes: " 6 × 1 km at 10k pace ",
      });
      expect(result.content[0].text).toContain('notes: "6 × 1 km at 10k pace"');
      expect((await saved(planId)).activities[0].notes).toBe("6 × 1 km at 10k pace");
    });

    it("names it after its type, and gym sessions have no distance", async () => {
      const planId = await alicesPlan([]);
      await edit("add_activity", { planId, date: "2026-12-08", type: "long", distance: 14, status: "completed" });
      await edit("add_activity", { planId, date: "2026-12-09", type: "gym" });

      const [long, gym] = (await saved(planId)).activities;
      expect(gym).toEqual({ id: expect.any(String), name: "Gym", date: "2026-12-09", type: "gym" });
      expect([long]).toMatchObject([
        {
          name: "Long run",
          runType: "long",
          distance: 14,
          intenseDistance: 0,
          status: "completed",
          actual: { distance: 14, intenseDistance: 0 },
        },
      ]);
    });

    it("refuses a distance for a gym session", async () => {
      const planId = await alicesPlan();
      const result = await edit("add_activity", { planId, date: "2026-12-09", type: "gym", distance: 5 });
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe("Gym sessions have no distance.");
    });

    it("refuses days outside the plan, full days, runs without a distance and too much intense distance", async () => {
      const planId = await alicesPlan([
        easy,
        { ...easy, id: "easy-2" },
        { ...easy, id: "easy-3" },
      ]);
      const cases: [object, string][] = [
        [{ date: "2027-01-04", type: "easy", distance: 5 }, "2027-01-04 is outside the plan, which runs from 2026-12-07 to 2027-01-03."],
        [{ date: "2026-12-08", type: "easy", distance: 5 }, "2026-12-08 already has 3 activities, the most a day can have."],
        [{ date: "2026-12-09", type: "easy" }, "A run needs a distance."],
        [
          { date: "2026-12-09", type: "workout", distance: 5, intenseDistance: 6 },
          "Not saved: Activity on 2026-12-09: intense distance can't be more than the distance.",
        ],
      ];
      for (const [args, message] of cases) {
        const result = await edit("add_activity", { planId, ...args });
        expect(result.isError).toBe(true);
        expect(result.content[0].text).toBe(message);
      }
      expect((await saved(planId)).version).toBe(2);
    });

    it("refuses a date that doesn't exist", async () => {
      const planId = await alicesPlan();
      const result = await edit("add_activity", { planId, date: "2026-12-32", type: "easy", distance: 5 });
      const rollsOver = await edit("add_activity", { planId, date: "2026-11-31", type: "easy", distance: 5 });

      for (const r of [result, rollsOver]) {
        expect(r.isError).toBe(true);
        expect(r.content[0].text).toContain("Use a real date, YYYY-MM-DD");
      }
      expect((await saved(planId)).version).toBe(2);
    });
  });

  describe("update_activity", () => {
    it("changes only the given fields, and changing the plan of a done run keeps what was run", async () => {
      const ran = { distance: 6, intenseDistance: 0 };
      const planId = await alicesPlan([{ ...easy, name: "Recovery jog", status: "completed", actual: ran }]);
      const result = await edit("update_activity", { planId, activityId: "easy-1", distance: 8, type: "long" });

      expect(result.content[0].text).toMatch(/^Updated Recovery jog \(id: easy-1\) on 2026-12-08\.\n\nWeek 1 /);
      expect((await saved(planId)).activities).toEqual([
        { ...easy, name: "Recovery jog", distance: 8, runType: "long", status: "completed", actual: ran },
      ]);
    });

    it("records what was run, keeping the plan", async () => {
      const planId = await alicesPlan([{ ...easy, distance: 8 }]);
      const result = await edit("update_activity", { planId, activityId: "easy-1", status: "completed", actualDistance: 7 });

      expect(result.content[0].text).toContain("Easy run (id: easy-1), 8 km, easy, done, ran 7 km");
      expect(result.content[0].text).toContain("- Distance: 7 km.");
      expect((await saved(planId)).activities).toEqual([
        { ...easy, distance: 8, status: "completed", actual: { distance: 7, intenseDistance: 0 } },
      ]);
    });

    it("records a run marked completed as run to plan, and forgets it when it's no longer done", async () => {
      const planId = await alicesPlan();
      await edit("update_activity", { planId, activityId: "easy-1", status: "completed" });
      expect((await saved(planId)).activities[0]).toMatchObject({ actual: { distance: 6, intenseDistance: 0 } });

      await edit("update_activity", { planId, activityId: "easy-1", status: "missed" });
      expect((await saved(planId)).activities[0]).toEqual({ ...easy, status: "missed" });
    });

    it("replaces notes, keeps them when not given, and clears them with an empty string", async () => {
      const planId = await alicesPlan([{ ...easy, notes: "Flat route" }]);
      await edit("update_activity", { planId, activityId: "easy-1", status: "completed" });
      expect((await saved(planId)).activities[0].notes).toBe("Flat route");

      await edit("update_activity", { planId, activityId: "easy-1", notes: "Flat route. Felt easy" });
      expect((await saved(planId)).activities[0].notes).toBe("Flat route. Felt easy");

      await edit("update_activity", { planId, activityId: "easy-1", notes: "" });
      expect((await saved(planId)).activities[0]).not.toHaveProperty("notes");
    });

    it("turns a run into a gym session with no distance, and a gym session into a run only with one", async () => {
      const planId = await alicesPlan([{ ...easy, status: "completed", actual: { distance: 6, intenseDistance: 0 } }]);
      await edit("update_activity", { planId, activityId: "easy-1", type: "gym" });
      expect((await saved(planId)).activities[0]).toEqual({
        id: "easy-1",
        name: "Gym",
        date: "2026-12-08",
        type: "gym",
        status: "completed",
      });

      const noDistance = await edit("update_activity", { planId, activityId: "easy-1", type: "easy" });
      expect(noDistance.content[0].text).toBe("A run needs a distance.");
      await edit("update_activity", { planId, activityId: "easy-1", type: "easy", distance: 5 });
      expect((await saved(planId)).activities[0]).toEqual({
        ...easy,
        distance: 5,
        status: "completed",
        actual: { distance: 5, intenseDistance: 0 },
      });
    });

    it("refuses a distance for a gym session", async () => {
      const planId = await alicesPlan([{ id: "gym-1", name: "Gym", date: "2026-12-08", type: "gym" }]);
      for (const args of [{ distance: 5 }, { actualDistance: 5, status: "completed" }, { type: "gym", intenseDistance: 1 }]) {
        const result = await edit("update_activity", { planId, activityId: "gym-1", ...args });
        expect(result.isError).toBe(true);
        expect(result.content[0].text).toBe("Gym sessions have no distance.");
      }
    });

    it("refuses a distance run for a run that isn't completed", async () => {
      const planId = await alicesPlan();
      const result = await edit("update_activity", { planId, activityId: "easy-1", actualDistance: 5 });
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe(
        "Only runs marked completed have a distance run. Give status completed as well."
      );
    });

    it("renames a default name with the type, and planned clears the status", async () => {
      const planId = await alicesPlan([{ ...easy, status: "missed" }]);
      await edit("update_activity", { planId, activityId: "easy-1", type: "race", status: "planned" });

      const [activity] = (await saved(planId)).activities;
      expect(activity).toEqual({ ...easy, name: "Race", runType: "race" });
    });

    it("refuses unknown activities, empty changes and intense distance over the distance", async () => {
      const planId = await alicesPlan([{ ...easy, intenseDistance: 4 }]);
      const cases: [object, string][] = [
        [{ activityId: "nope", distance: 5 }, "No activity with id nope in this plan. Use get_plan to see activity ids."],
        [{ activityId: "easy-1" }, "Nothing to change."],
        [{ activityId: "easy-1", distance: 3 }, "Not saved: Activity on 2026-12-08: intense distance can't be more than the distance."],
      ];
      for (const [args, message] of cases) {
        const result = await edit("update_activity", { planId, ...args });
        expect(result.isError).toBe(true);
        expect(result.content[0].text).toBe(message);
      }
    });
  });

  describe("move_activity", () => {
    it("moves the activity and shows both weeks", async () => {
      const planId = await alicesPlan();
      const result = await edit("move_activity", { planId, activityId: "easy-1", date: "2026-12-26" });

      const text: string = result.content[0].text;
      expect(text).toMatch(/^Moved Easy run \(id: easy-1\) from 2026-12-08 to 2026-12-26\.\n\n/);
      expect(text).toContain("Week 1 (2026-12-07 to 2026-12-13):\n- Distance: 0 km.");
      expect(text).not.toContain("Week 2 ");
      expect(text).toContain("Sat 2026-12-26: Easy run (id: easy-1), 6 km, easy");
      expect((await saved(planId)).activities).toEqual([{ ...easy, date: "2026-12-26" }]);
    });

    it("refuses the same day, days outside the plan and full days", async () => {
      const planId = await alicesPlan([
        easy,
        ...["a", "b", "c"].map((id) => ({ ...easy, id, date: "2026-12-09" })),
      ]);
      const cases: [string, string][] = [
        ["2026-12-08", "Easy run (id: easy-1) is already on 2026-12-08."],
        ["2026-12-06", "2026-12-06 is outside the plan, which runs from 2026-12-07 to 2027-01-03."],
        ["2026-12-09", "2026-12-09 already has 3 activities, the most a day can have."],
        ["2026-12-32", "Use a real date, YYYY-MM-DD"],
      ];
      for (const [date, message] of cases) {
        const result = await edit("move_activity", { planId, activityId: "easy-1", date });
        expect(result.isError).toBe(true);
        expect(result.content[0].text).toContain(message);
      }
    });
  });

  describe("delete_activity", () => {
    it("deletes the activity", async () => {
      const planId = await alicesPlan([easy, { ...easy, id: "easy-2", date: "2026-12-10" }]);
      const result = await edit("delete_activity", { planId, activityId: "easy-1" });

      expect(result.content[0].text).toMatch(/^Deleted Easy run \(id: easy-1\) from 2026-12-08\.\n\nWeek 1 /);
      expect((await saved(planId)).activities.map((a) => a.id)).toEqual(["easy-2"]);
    });
  });

  it("treats someone else's plan as not found", async () => {
    const planId = await alicesPlan();
    const result = await edit("delete_activity", { planId, activityId: "easy-1" }, BOB);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(`No plan with id ${planId}. Use list_plans to see the user's plans.`);
    expect((await saved(planId)).activities).toHaveLength(1);
  });

  it("gives Claude a plain message when saving fails unexpectedly, and logs the real error", async () => {
    const planId = await alicesPlan();
    const failure = new Error('Failed query: delete from "activities"\nparams: Easy run, private notes');
    const failing = new Proxy(db, {
      get: (target, prop, receiver) =>
        prop === "transaction"
          ? () => {
              throw failure;
            }
          : Reflect.get(target, prop, receiver),
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await call(ALICE, "tools/call", { name: "delete_activity", arguments: { planId, activityId: "easy-1" } }, failing);

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Not saved: something went wrong in Buildweeks. Try again in a moment.");
    expect(logged).toHaveBeenCalledWith("MCP edit failed", failure);
    logged.mockRestore();
  });

  it("doesn't let a viewer edit", async () => {
    const planId = await alicesPlan();
    await db.insert(schema.planMembers).values({ planId, userId: BOB, role: "viewer" });

    const result = await edit("delete_activity", { planId, activityId: "easy-1" }, BOB);

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Not saved: the user can view this plan but not edit it.");
    expect((await saved(planId)).activities).toHaveLength(1);
  });
});

describe("formatPlanList", () => {
  const summary = (id: string, startDate: string, endDate: string): PlanSummary => ({
    id,
    name: `Plan ${id}`,
    startDate,
    endDate,
    weekCount: 4,
    totalDistance: 120.25,
    weeks: [],
    activities: [],
  });

  it("puts current plans first and shows distance and status", () => {
    const text = formatPlanList(
      [summary("past", "2026-01-05", "2026-02-01"), summary("now", "2026-11-30", "2026-12-27")],
      "2026-12-02"
    );
    expect(text).toBe(
      "- Plan now (id: now): 2026-11-30 to 2026-12-27, 4 weeks, 120.3 km in total, current\n" +
        "- Plan past (id: past): 2026-01-05 to 2026-02-01, 4 weeks, 120.3 km in total, past"
    );
  });

  it("says so when there are no plans", () => {
    expect(formatPlanList([], "2026-12-02")).toBe("You have no plans yet. Create one at buildweeks.app.");
  });
});
