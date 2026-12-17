import { describe, expect, it } from "vitest";
import { activityFields, applyBatch, diffPlans, type Batch, type Change } from "./plan-changes";
import type { PlanEdits } from "./plan-edits";
import type { Activity, Run } from "./types";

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

const plan = (activities: Activity[], extra: Partial<PlanEdits> = {}): PlanEdits => ({
  name: "Spring build",
  startDate: "2026-12-07",
  weekCount: 8,
  priorWeeklyDistances: [],
  priorLongestRun: null,
  blockStarts: [],
  activities,
  ...extra,
});

const batch = (...changes: Change[]): Batch => ({ batchId: "b1", label: "Edit", changes });

// Applies a batch and expects it to fit
const applied = (to: PlanEdits, b: Batch): PlanEdits => {
  const result = applyBatch(to, b);
  if ("problem" in result) throw new Error(result.problem);
  return result.plan;
};

const problemOf = (to: PlanEdits, b: Batch) => {
  const result = applyBatch(to, b);
  return "problem" in result ? result.problem : null;
};

describe("diffPlans", () => {
  it("finds nothing between equal plans", () => {
    const p = plan([run("a", "2026-12-08", 6)], { blockStarts: ["2026-12-21"] });
    expect(diffPlans(p, structuredClone(p))).toEqual([]);
  });

  it("gives removals, then the plan's fields, then updates and additions, with only the fields that changed", () => {
    const prev = plan([run("a", "2026-12-08", 6), run("b", "2026-12-09", 8), gym("c", "2026-12-10")]);
    const next = plan([run("b", "2026-12-12", 8, { notes: "With Sam" }), gym("c", "2026-12-10"), run("d", "2026-12-13", 16)], {
      name: "Renamed",
      priorWeeklyDistances: [30],
    });
    expect(diffPlans(prev, next)).toEqual([
      { kind: "activity.remove", activity: prev.activities[0] },
      { kind: "plan.update", before: { name: "Spring build", priorWeeklyDistances: [] }, after: { name: "Renamed", priorWeeklyDistances: [30] } },
      { kind: "activity.update", id: "b", before: { date: "2026-12-09", notes: null }, after: { date: "2026-12-12", notes: "With Sam" } },
      { kind: "activity.add", activity: next.activities[2] },
    ]);
  });

  it("turns a run into gym as one update of its flat fields", () => {
    const [change] = diffPlans(plan([run("a", "2026-12-08", 6)]), plan([gym("a", "2026-12-08")]));
    expect(change).toEqual({
      kind: "activity.update",
      id: "a",
      before: { name: "Run", type: "run", runType: "easy", distance: 6, intenseDistance: 0 },
      after: { name: "Gym", type: "gym", runType: null, distance: null, intenseDistance: null },
    });
  });

  it("applies back to the plan it came from", () => {
    const prev = plan([run("a", "2026-12-08", 6), run("b", "2026-12-09", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } })]);
    const next = plan([run("b", "2026-12-09", 8, { status: "missed" }), gym("a", "2026-12-08"), run("d", "2026-12-13", 16)], {
      blockStarts: ["2026-12-21"],
    });
    const result = applied(prev, batch(...diffPlans(prev, next)));
    expect(result).toEqual({ ...next, activities: expect.arrayContaining(next.activities) });
    expect(result.activities).toHaveLength(3);
  });

  it("survives JSON, as it's sent and stored", () => {
    const prev = plan([run("a", "2026-12-08", 6, { notes: "Hills" })]);
    const next = plan([run("a", "2026-12-08", 6)]);
    const changes = JSON.parse(JSON.stringify(diffPlans(prev, next)));
    expect(applied(prev, batch(...changes))).toEqual(next);
  });
});

describe("applyBatch", () => {
  const base = plan([run("a", "2026-12-08", 6), run("b", "2026-12-08", 8), run("c", "2026-12-10", 10)]);

  it("keeps someone else's change to a different field or activity", () => {
    const theirs = applied(base, batch({ kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 7 } }));
    const mine = applied(theirs, batch({ kind: "activity.update", id: "a", before: { name: "Run" }, after: { name: "Hills" } }));
    expect(mine.activities[0]).toMatchObject({ name: "Hills", distance: 7 });
  });

  it("rejects a change to a field someone else changed since", () => {
    const theirs = applied(base, batch({ kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 7 } }));
    expect(problemOf(theirs, batch({ kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 9 } }))).toBe(
      "the activity was changed elsewhere"
    );
  });

  it("lets the later save win on notes", () => {
    const theirs = applied(base, batch({ kind: "activity.update", id: "a", before: { notes: null }, after: { notes: "Theirs" } }));
    const mine = applied(theirs, batch({ kind: "activity.update", id: "a", before: { notes: null }, after: { notes: "Mine" } }));
    expect(mine.activities[0].notes).toBe("Mine");
  });

  it("rejects changing or removing an activity deleted since", () => {
    const theirs = applied(base, batch({ kind: "activity.remove", activity: base.activities[0] }));
    expect(problemOf(theirs, batch({ kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 7 } }))).toBe(
      "the activity was deleted elsewhere"
    );
    expect(problemOf(theirs, batch({ kind: "activity.remove", activity: base.activities[0] }))).toBe("the activity was deleted elsewhere");
  });

  it("rejects removing an activity changed since, rather than throwing the change away", () => {
    const theirs = applied(base, batch({ kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 7 } }));
    expect(problemOf(theirs, batch({ kind: "activity.remove", activity: base.activities[0] }))).toBe("the activity was changed elsewhere");
  });

  it("rejects adding an activity whose id is taken", () => {
    expect(problemOf(base, batch({ kind: "activity.add", activity: run("a", "2026-12-09", 5) }))).toBe(
      "an activity with the same id is already in the plan"
    );
  });

  it("rejects a change to the plan's fields that someone else changed since", () => {
    const theirs = applied(base, batch({ kind: "plan.update", before: { blockStarts: [] }, after: { blockStarts: ["2026-12-21"] } }));
    expect(problemOf(theirs, batch({ kind: "plan.update", before: { blockStarts: [] }, after: { blockStarts: ["2027-01-04"] } }))).toBe(
      "the plan was changed elsewhere"
    );
    expect(applied(theirs, batch({ kind: "plan.update", before: { name: "Spring build" }, after: { name: "Renamed" } }))).toMatchObject({
      name: "Renamed",
      blockStarts: ["2026-12-21"],
    });
  });

  it("puts a moved activity last on its new day", () => {
    const moved = applied(base, batch({ kind: "activity.update", id: "c", before: { date: "2026-12-10" }, after: { date: "2026-12-08" } }));
    expect(moved.activities.map((a) => a.id)).toEqual(["a", "b", "c"]);
    const back = applied(moved, batch({ kind: "activity.update", id: "a", before: { date: "2026-12-08" }, after: { date: "2026-12-10" } }));
    expect(back.activities.map((a) => a.id)).toEqual(["b", "c", "a"]);
  });

  it("gives a run marked done its distance run, as planned", () => {
    const done = applied(base, batch({ kind: "activity.update", id: "a", before: { status: null }, after: { status: "completed" } }));
    expect(activityFields(done.activities[0])).toMatchObject({ actualDistance: 6, actualIntenseDistance: 0 });
  });

  it("applies all of a batch or none of it", () => {
    const b = batch(
      { kind: "activity.update", id: "a", before: { distance: 6 }, after: { distance: 7 } },
      { kind: "activity.update", id: "z", before: { distance: 6 }, after: { distance: 7 } }
    );
    expect(problemOf(base, b)).toBe("the activity was deleted elsewhere");
  });

  it("checks the plan's rules at the end of the batch, not after each change", () => {
    const full = plan([1, 2, 3].map((n) => run(`r${n}`, "2026-12-08", n)));
    const swap = batch(
      { kind: "activity.add", activity: run("r4", "2026-12-08", 4) },
      { kind: "activity.remove", activity: full.activities[0] }
    );
    expect(applied(full, swap).activities).toHaveLength(3);
    expect(problemOf(full, batch({ kind: "activity.add", activity: run("r4", "2026-12-08", 4) }))).toMatch(/2026-12-08 has 4 activities/);
  });
});
