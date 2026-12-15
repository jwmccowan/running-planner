import { describe, expect, it } from "vitest";
import { applyPlanAction } from "./plan-actions";
import type { PlanEdits } from "./plan-edits";
import type { Run } from "./types";

const run = (id: string, date: string, distance = 5): Run => ({
  id,
  name: "Easy run",
  date,
  distance,
  intenseDistance: 0,
  type: "run",
  runType: "easy",
});

// 2 weeks starting Mon 2026-12-07
const plan: PlanEdits = {
  name: "Winter build",
  startDate: "2026-12-07",
  weekCount: 2,
  priorWeeklyDistances: [],
  priorLongestRun: null,
  blockStarts: [],
  activities: [run("tue", "2026-12-08"), run("sun", "2026-12-13", 12)],
};

describe("applyPlanAction", () => {
  it("applies what was asked for to the plan as it is", () => {
    const moved = applyPlanAction(plan, { kind: "move", activityId: "tue", date: "2026-12-09" });
    expect(moved.activities.map((a) => a.date)).toEqual(["2026-12-13", "2026-12-09"]);
    const logged = applyPlanAction(moved, { kind: "setStatus", activityId: "sun", status: "completed" });
    expect(logged.activities[0]).toMatchObject({ status: "completed", actual: { distance: 12, intenseDistance: 0 } });
    expect(applyPlanAction(logged, { kind: "addBlock", weekStart: "2026-12-14" }).blockStarts).toEqual(["2026-12-14"]);
  });

  it("settings apply to the activities there are when they land, not when the dialog opened", () => {
    const later = applyPlanAction(plan, {
      kind: "editDay",
      date: "2026-12-16",
      changes: { added: [run("added", "2026-12-16")], changed: [], removed: [] },
    });
    const result = applyPlanAction(later, {
      kind: "settings",
      choice: { name: "Winter build", startDate: "2026-12-07", weekCount: 2, moveActivities: true },
    });
    expect(result.activities.map((a) => a.id)).toEqual(["tue", "sun", "added"]);
  });

  it("leaves the plan as it was when the action no longer fits", () => {
    const logged = applyPlanAction(plan, { kind: "setStatus", activityId: "tue", status: "missed" });
    expect(applyPlanAction(logged, { kind: "generateWeek", weekStart: "2026-12-07", generated: [] })).toBe(logged);
    expect(applyPlanAction(plan, { kind: "move", activityId: "tue", date: "2026-12-21" })).toBe(plan);
  });
});
