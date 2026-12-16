import { describe, expect, it } from "vitest";
import { activityLabel, chipName, comparedWithPlan, distanceLabel, nextStatus, runName, showsDistance, statusLabel } from "./activity-labels";
import type { GymSession, Run } from "./types";

const run = (overrides: Partial<Run> = {}): Run => ({
  id: "r",
  name: "Easy run",
  date: "2026-02-10",
  type: "run",
  runType: "easy",
  distance: 8,
  intenseDistance: 0,
  ...overrides,
});

const gym: GymSession = { id: "g", name: "Gym", date: "2026-02-10", type: "gym" };

describe("status", () => {
  it("cycles planned → done → missed → planned", () => {
    expect(nextStatus(undefined)).toBe("completed");
    expect(nextStatus("completed")).toBe("missed");
    expect(nextStatus("missed")).toBeUndefined();
  });

  it("says what the button will do", () => {
    expect(statusLabel(undefined)).toBe("Planned: mark done");
    expect(statusLabel("completed")).toBe("Done: mark missed");
    expect(statusLabel("missed")).toBe("Missed: mark planned");
  });
});

describe("distances", () => {
  it("is the plan until a done run differs from it", () => {
    expect(distanceLabel(run())).toBe("8 km");
    expect(distanceLabel(run({ status: "completed", actual: { distance: 8, intenseDistance: 0 } }))).toBe("8 km");
    expect(distanceLabel(run({ status: "completed", actual: { distance: 7, intenseDistance: 0 } }))).toBe(
      "7 km, 8 km planned",
    );
  });

  it("shows a distance for runs with one, and done runs that ran none of a plan", () => {
    expect(showsDistance(run())).toBe(true);
    expect(showsDistance(run({ distance: 0 }))).toBe(false);
    expect(showsDistance(run({ status: "completed", actual: { distance: 0, intenseDistance: 0 } }))).toBe(true);
  });
});

describe("names", () => {
  it("uses the type while the name is the default", () => {
    expect(chipName(run())).toBe("Easy");
    expect(runName(run({ runType: "long", name: "Long run" }))).toBe("Long run");
    expect(chipName(run({ runType: "long", name: "Long run" }))).toBe("Long");
    expect(runName(gym)).toBe("Gym");
  });

  it("uses the runner's own name", () => {
    expect(chipName(run({ name: "River loop" }))).toBe("River loop");
    expect(runName(run({ name: "River loop" }))).toBe("River loop");
  });
});

describe("labels", () => {
  it("names the run, its distance and its status", () => {
    expect(activityLabel(run())).toBe("Easy, 8 km");
    expect(activityLabel(run({ status: "missed" }))).toBe("Easy, 8 km, missed");
    expect(activityLabel(run({ status: "completed", actual: { distance: 7, intenseDistance: 0 } }))).toBe(
      "Easy, 7 km, 8 km planned, done",
    );
    expect(activityLabel(gym)).toBe("Gym");
  });
});

describe("compared with the plan", () => {
  it("says how far under or over, to 0.1 km", () => {
    expect(comparedWithPlan(8, 8)).toBe("As planned");
    expect(comparedWithPlan(8.02, 8)).toBe("As planned");
    expect(comparedWithPlan(6, 8)).toBe("2 km under plan");
    expect(comparedWithPlan(9.5, 8.5)).toBe("1 km over plan");
  });
});
