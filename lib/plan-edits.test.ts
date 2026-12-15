import { describe, expect, it } from "vitest";
import {
  addActivity,
  addBlock,
  applyGeneratedWeek,
  changeSettings,
  canMoveActivity,
  canPlaceBlock,
  changeActivity,
  changeProblem,
  dayProblem,
  dayChanges,
  deleteActivity,
  editDay,
  loggedInWeek,
  logActivity,
  moveActivity,
  moveProblem,
  moveBlock,
  removeBlock,
  replaceWeek,
  setActivityStatus,
  setPriorWeeks,
  updateActivity,
  withNotes,
  type PlanEdits,
} from "./plan-edits";
import type { Activity, Run } from "./types";

function run(id: string, date: string, distance = 5): Run {
  return { id, name: "Easy run", date, distance, intenseDistance: 0, type: "run", runType: "easy" };
}

// 4 weeks starting Mon 2026-12-07, with a block starting in week 3 and a full Friday
const plan: PlanEdits = {
  name: "Winter build",
  startDate: "2026-12-07",
  weekCount: 4,
  priorWeeklyDistances: [20, 25],
  priorLongestRun: 12,
  blockStarts: ["2026-12-21"],
  activities: [
    run("tue", "2026-12-08"),
    run("wed", "2026-12-09"),
    run("fri-1", "2026-12-11"),
    run("fri-2", "2026-12-11"),
    run("fri-3", "2026-12-11"),
  ],
};

const ids = (edits: PlanEdits) => edits.activities.map((a) => a.id);
const dateOf = (edits: PlanEdits, id: string) => edits.activities.find((a) => a.id === id)?.date;

describe("dayChanges", () => {
  const before = [run("a", "2026-12-08"), run("b", "2026-12-08"), run("c", "2026-12-08")];

  it("lists what was added, changed and removed, and nothing for what wasn't touched", () => {
    const after = [before[0], { ...before[1], distance: 8 }, run("new", "2026-12-08")];
    expect(dayChanges(before, after)).toEqual({
      added: [run("new", "2026-12-08")],
      changed: [{ ...before[1], distance: 8 }],
      removed: ["c"],
    });
  });

  it("doesn't count an activity rebuilt with its fields in another order as changed", () => {
    const { runType, type, ...rest } = before[0];
    expect(dayChanges(before, [{ runType, type, ...rest }, before[1], before[2]]).changed).toEqual([]);
  });
});

describe("editDay", () => {
  it("changes and removes only what it's given, keeps the day's order, and adds new activities last", () => {
    const result = editDay(plan, "2026-12-11", {
      added: [run("new", "2026-12-11", 3)],
      changed: [run("fri-3", "2026-12-11", 9)],
      removed: ["fri-1"],
    });
    expect(ids(result)).toEqual(["tue", "wed", "fri-2", "fri-3", "new"]);
    expect(result.activities.find((a) => a.id === "fri-3")).toEqual(run("fri-3", "2026-12-11", 9));
  });

  it("leaves an activity alone that's no longer on the day, and keeps the day within its limit", () => {
    const result = editDay(plan, "2026-12-11", {
      added: [run("fourth", "2026-12-11")],
      changed: [run("tue", "2026-12-11", 9)],
      removed: ["wed"],
    });
    expect(result.activities).toEqual(plan.activities);
  });

  it("leaves the plan as it is when nothing changed", () => {
    expect(editDay(plan, "2026-12-08", { added: [], changed: [], removed: [] })).toBe(plan);
  });
});

describe("replaceWeek", () => {
  it("replaces every activity in that Monday-to-Sunday week and leaves other weeks alone", () => {
    const withNextWeek = { ...plan, activities: [...plan.activities, run("next-mon", "2026-12-14")] };
    const result = replaceWeek(withNextWeek, "2026-12-07", [run("new", "2026-12-13", 12)]);
    expect(ids(result)).toEqual(["next-mon", "new"]);
  });
});

describe("setActivityStatus", () => {
  it("sets and clears one activity's status", () => {
    const completed = setActivityStatus(plan, "tue", "completed");
    expect(completed.activities.find((a) => a.id === "tue")?.status).toBe("completed");
    expect(completed.activities.filter((a) => a.status !== undefined)).toHaveLength(1);
    expect(setActivityStatus(completed, "tue", undefined).activities.find((a) => a.id === "tue")?.status).toBeUndefined();
    expect(plan.activities[0].status).toBeUndefined();
  });

  it("records a run marked done as run to plan, and forgets it when it's no longer done", () => {
    const done = setActivityStatus(plan, "tue", "completed");
    expect(done.activities.find((a) => a.id === "tue")).toMatchObject({ actual: { distance: 5, intenseDistance: 0 } });
    const missed = setActivityStatus(done, "tue", "missed");
    expect(missed.activities.find((a) => a.id === "tue")).not.toHaveProperty("actual");
  });
});

describe("logActivity", () => {
  const find = (edits: PlanEdits, id: string) => edits.activities.find((a) => a.id === id)!;

  it("logs a run done with what was run and notes, leaving the plan as it was", () => {
    const logged = logActivity(plan, "tue", {
      status: "completed",
      actual: { distance: 4, intenseDistance: 0 },
      notes: "  Calf tight, cut it short  ",
    });
    expect(find(logged, "tue")).toMatchObject({
      status: "completed",
      distance: 5,
      actual: { distance: 4, intenseDistance: 0 },
      notes: "Calf tight, cut it short",
    });
    expect(ids(logged)).toEqual(ids(plan));
    expect(find(plan, "tue").status).toBeUndefined();
  });

  it("logs a run done to plan when no distance is given", () => {
    expect(find(logActivity(plan, "tue", { status: "completed", notes: "" }), "tue")).toMatchObject({
      actual: { distance: 5, intenseDistance: 0 },
    });
  });

  it("logs a run missed without what was run, and blank notes remove the notes", () => {
    const done = logActivity(plan, "tue", { status: "completed", actual: { distance: 6, intenseDistance: 0 }, notes: "Plan" });
    const missed = logActivity(done, "tue", { status: "missed", actual: { distance: 6, intenseDistance: 0 }, notes: "  " });
    expect(find(missed, "tue").status).toBe("missed");
    expect(find(missed, "tue")).not.toHaveProperty("actual");
    expect(find(missed, "tue")).not.toHaveProperty("notes");
  });

  it("gives gym no distance run", () => {
    const gym: Activity = { id: "gym", name: "Gym", date: "2026-12-08", type: "gym" };
    const logged = logActivity({ ...plan, activities: [gym] }, "gym", { status: "completed", notes: "Legs" });
    expect(find(logged, "gym")).toEqual({ ...gym, status: "completed", notes: "Legs" });
  });
});

describe("moveActivity", () => {
  it("moves an activity to another day", () => {
    expect(canMoveActivity(plan, "tue", "2026-12-10")).toBe(true);
    const result = moveActivity(plan, "tue", "2026-12-10");
    expect(dateOf(result, "tue")).toBe("2026-12-10");
    expect(dateOf(plan, "tue")).toBe("2026-12-08");
  });

  it("allows a day up to the per-day limit", () => {
    const twoOnWed = moveActivity(plan, "tue", "2026-12-09");
    expect(dateOf(twoOnWed, "tue")).toBe("2026-12-09");
  });

  it("puts a moved activity last on its new day", () => {
    expect(ids(moveActivity(plan, "tue", "2026-12-09"))).toEqual(["wed", "fri-1", "fri-2", "fri-3", "tue"]);
  });

  it("won't move onto a full day, onto its own day, outside the plan, or move an unknown activity", () => {
    for (const [id, date] of [
      ["tue", "2026-12-11"],
      ["tue", "2026-12-08"],
      ["tue", "2027-01-04"],
      ["missing", "2026-12-10"],
    ]) {
      expect(canMoveActivity(plan, id, date)).toBe(false);
      expect(moveActivity(plan, id, date)).toBe(plan);
    }
  });

  it("says why a move can't be made", () => {
    const tue = plan.activities[0];
    expect(moveProblem(plan, tue, "2026-12-08")).toBe("same-day");
    expect(moveProblem(plan, tue, "2026-12-11")).toBe("day-full");
    expect(moveProblem(plan, tue, "2026-12-06")).toBe("outside-plan");
    expect(moveProblem(plan, tue, "2026-12-10")).toBeNull();
  });
});

describe("addActivity and deleteActivity", () => {
  it("adds an activity last, on a day inside the plan with room for it", () => {
    expect(dayProblem(plan, "2026-12-10")).toBeNull();
    expect(ids(addActivity(plan, run("thu", "2026-12-10")))).toEqual(["tue", "wed", "fri-1", "fri-2", "fri-3", "thu"]);
  });

  it("won't add to a full day or outside the plan", () => {
    expect(dayProblem(plan, "2026-12-11")).toBe("day-full");
    expect(dayProblem(plan, "2027-01-04")).toBe("outside-plan");
    expect(addActivity(plan, run("x", "2026-12-11"))).toBe(plan);
    expect(addActivity(plan, run("x", "2027-01-04"))).toBe(plan);
  });

  it("deletes one activity", () => {
    expect(ids(deleteActivity(plan, "wed"))).toEqual(["tue", "fri-1", "fri-2", "fri-3"]);
  });
});

describe("changeActivity", () => {
  const easy = run("tue", "2026-12-08", 6);
  const gym: Activity = { id: "gym", name: "Gym", date: "2026-12-08", type: "gym" };

  it("changes only what's given, and a default name follows the type", () => {
    expect(changeActivity(easy, { distance: 8 })).toEqual({ ...easy, distance: 8 });
    expect(changeActivity(easy, { kind: "long" })).toEqual({ ...easy, name: "Long run", runType: "long" });
    const renamed = { ...easy, name: "River loop" };
    expect(changeActivity(renamed, { kind: "long" })).toEqual({ ...renamed, runType: "long" });
  });

  it("keeps what was run when the plan changes, and records a run only now done as run to plan", () => {
    const done = { ...easy, status: "completed" as const, actual: { distance: 5, intenseDistance: 0 } };
    expect(changeActivity(done, { distance: 10 })).toEqual({ ...done, distance: 10 });
    expect(changeActivity(easy, { status: "completed" })).toEqual({
      ...easy,
      status: "completed",
      actual: { distance: 6, intenseDistance: 0 },
    });
    expect(changeActivity(done, { status: "planned" })).toEqual(easy);
  });

  it("turns a run into gym with no distance, and gym into a run only with one", () => {
    expect(changeActivity(easy, { kind: "gym" })).toEqual({ id: "tue", name: "Gym", date: "2026-12-08", type: "gym" });
    expect(changeProblem(gym, { kind: "easy" })).toBe("run-needs-distance");
    expect(changeActivity(gym, { kind: "easy" })).toBe(gym);
    expect(changeActivity(gym, { kind: "easy", distance: 5 })).toEqual({ ...easy, id: "gym", distance: 5 });
  });

  it("refuses a distance for gym, and a distance run for a run that isn't done", () => {
    expect(changeProblem(gym, { distance: 5 })).toBe("gym-has-no-distance");
    expect(changeProblem(easy, { kind: "gym", intenseDistance: 1 })).toBe("gym-has-no-distance");
    expect(changeProblem(easy, { actual: { distance: 5 } })).toBe("distance-run-needs-done");
    expect(changeProblem(easy, { status: "completed", actual: { distance: 5 } })).toBeNull();
  });

  it("replaces trimmed notes, keeps them when not given, and clears them when blank", () => {
    const noted = { ...easy, notes: "Hilly" };
    expect(changeActivity(noted, { notes: "  Flat route  " })).toEqual({ ...easy, notes: "Flat route" });
    expect(changeActivity(noted, { distance: 7 })).toEqual({ ...noted, distance: 7 });
    expect(changeActivity(noted, { notes: " " })).toEqual(easy);
  });

  it("updates one activity in the plan", () => {
    const updated = updateActivity(plan, "wed", { kind: "long", distance: 14 });
    expect(updated.activities[1]).toEqual({ ...run("wed", "2026-12-09", 14), name: "Long run", runType: "long" });
    expect(updated.activities[0]).toBe(plan.activities[0]);
  });
});

describe("withNotes", () => {
  it("trims notes, and blank notes are no notes", () => {
    const easy = run("tue", "2026-12-08");
    expect(withNotes(easy, "  Felt strong \n")).toEqual({ ...easy, notes: "Felt strong" });
    expect(withNotes({ ...easy, notes: "Old" }, "   ")).toEqual(easy);
  });
});

describe("generating a week", () => {
  const generated = [run("g1", "2026-12-08", 10), run("g2", "2026-12-10", 12)];

  it("replaces the week while nothing in it is logged", () => {
    expect(loggedInWeek(plan, "2026-12-07")).toEqual([]);
    expect(ids(applyGeneratedWeek(plan, "2026-12-07", generated))).toEqual(["g1", "g2"]);
  });

  it("won't replace a week with activities marked done or missed", () => {
    const logged = setActivityStatus(plan, "wed", "missed");
    expect(loggedInWeek(logged, "2026-12-07").map((a) => a.id)).toEqual(["wed"]);
    expect(applyGeneratedWeek(logged, "2026-12-07", generated)).toBe(logged);
  });
});

describe("blocks", () => {
  it("can start on any week but the first, once per week", () => {
    expect(canPlaceBlock(plan, "2026-12-14")).toBe(true);
    expect(canPlaceBlock(plan, "2026-12-07")).toBe(false);
    expect(canPlaceBlock(plan, "2026-12-21")).toBe(false);
  });

  it("adds a block in date order", () => {
    expect(addBlock(plan, "2026-12-28").blockStarts).toEqual(["2026-12-21", "2026-12-28"]);
    expect(addBlock(plan, "2026-12-14").blockStarts).toEqual(["2026-12-14", "2026-12-21"]);
    expect(plan.blockStarts).toEqual(["2026-12-21"]);
  });

  it("won't add a block where one can't start", () => {
    expect(addBlock(plan, "2026-12-07")).toBe(plan);
    expect(addBlock(plan, "2026-12-21")).toBe(plan);
  });

  it("removes a block", () => {
    expect(removeBlock(plan, "2026-12-21").blockStarts).toEqual([]);
  });

  it("moves a block, keeping date order", () => {
    const two = addBlock(plan, "2026-12-28");
    expect(moveBlock(two, "2026-12-28", "2026-12-14").blockStarts).toEqual(["2026-12-14", "2026-12-21"]);
  });

  it("won't move a block onto the first week or another block, or move one that doesn't exist", () => {
    const two = addBlock(plan, "2026-12-28");
    expect(moveBlock(two, "2026-12-28", "2026-12-07")).toBe(two);
    expect(moveBlock(two, "2026-12-28", "2026-12-21")).toBe(two);
    expect(moveBlock(two, "2026-12-14", "2026-12-14")).toBe(two);
  });
});

describe("changeSettings", () => {
  it("renames the plan, moves its activities and blocks with the start date, and keeps prior weeks", () => {
    const result = changeSettings(plan, { name: "Renamed", startDate: "2026-12-14", weekCount: 4, moveActivities: true });
    expect(result).toMatchObject({ name: "Renamed", startDate: "2026-12-14", weekCount: 4, blockStarts: ["2026-12-28"] });
    expect(dateOf(result, "tue")).toBe("2026-12-15");
    expect(result.priorWeeklyDistances).toEqual([20, 25]);
  });

  it("removes what falls outside the plan when activities stay on their dates", () => {
    const result = changeSettings(plan, { name: plan.name, startDate: "2026-12-14", weekCount: 3, moveActivities: false });
    expect(ids(result)).toEqual([]);
    expect(result.blockStarts).toEqual(["2026-12-21"]);
  });
});

describe("setPriorWeeks", () => {
  it("replaces prior weeks and keeps everything else", () => {
    expect(setPriorWeeks(plan, { priorWeeklyDistances: [30], priorLongestRun: null })).toEqual({
      ...plan,
      priorWeeklyDistances: [30],
      priorLongestRun: null,
    });
  });
});
