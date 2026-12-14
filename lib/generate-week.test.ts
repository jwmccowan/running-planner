import { describe, expect, it } from "vitest";
import { generateWeek, RUN_COUNTS, suggestedTargetForWeek, suggestedWeekTarget } from "./generate-week";
import { computeWeekSummaries } from "./calculations";
import type { Run } from "./types";

const monday = "2026-12-07";

function counter() {
  let n = 0;
  return () => `g${++n}`;
}

const summary = (activities: Run[]) =>
  activities.map((a) => [a.date, a.type === "run" ? a.runType : a.type, a.distance, a.intenseDistance]);

const total = (activities: Run[]) => activities.reduce((sum, a) => sum + a.distance, 0);

describe("suggestedWeekTarget", () => {
  it("is the bigger of the last two weeks plus 7.5%, rounded to 0.5 km", () => {
    expect(suggestedWeekTarget([40, 44], 42)).toBe(47.5);
    expect(suggestedWeekTarget([10], 10)).toBe(11);
  });

  it("comes back from a single down week to where the week before was", () => {
    expect(suggestedWeekTarget([50, 35], 45)).toBe(54);
  });

  it("is capped at the top of the ideal acute range", () => {
    expect(suggestedWeekTarget([40.1, 18], 30)).toBe(39); // 30 × 1.3
  });

  it("is null with no history", () => {
    expect(suggestedWeekTarget([], null)).toBeNull();
  });
});

describe("suggestedTargetForWeek", () => {
  it("takes the two weeks before it, prior weeks included", () => {
    const summaries = computeWeekSummaries([], "2026-12-07", 4, [30, 40, 44, 36]);
    // Week 1's last two weeks are the prior 44 and 36: 44 + 7.5% is 47.3, under the cap of 1.3 × 37.5
    expect(suggestedTargetForWeek([30, 40, 44, 36], summaries, "2026-12-07")).toBe(47.5);
    expect(suggestedTargetForWeek([30, 40, 44, 36], summaries, "2026-12-14")).toBe(suggestedWeekTarget([36, 0], summaries[1].chronicDistance));
    expect(suggestedTargetForWeek([30, 40, 44, 36], summaries, "2027-01-04")).toBeNull();
  });
});

describe("generateWeek", () => {
  it("builds a 3-run week around a long run of about half the week", () => {
    expect(summary(generateWeek(monday, 43, 3))).toEqual([
      ["2026-12-09", "workout", 10, 7],
      ["2026-12-11", "easy", 13, 0],
      ["2026-12-13", "long", 20, 0],
    ]);
  });

  it("gives a 4-run week a medium run, with a short easy run before the workout", () => {
    expect(summary(generateWeek(monday, 43, 4))).toEqual([
      ["2026-12-08", "easy", 11, 0],
      ["2026-12-10", "easy", 8, 0],
      ["2026-12-11", "workout", 9, 6],
      ["2026-12-13", "long", 15, 0],
    ]);
  });

  it("gives a 5-run week a medium run, then splits the rest", () => {
    expect(summary(generateWeek(monday, 43, 5))).toEqual([
      ["2026-12-08", "easy", 8, 0],
      ["2026-12-09", "workout", 9, 6],
      ["2026-12-11", "easy", 6, 0],
      ["2026-12-12", "easy", 6, 0],
      ["2026-12-13", "long", 14, 0],
    ]);
  });

  it("splits the rest of a 6-run week evenly", () => {
    expect(summary(generateWeek(monday, 43, 6))).toEqual([
      ["2026-12-08", "easy", 6, 0],
      ["2026-12-09", "workout", 9, 6],
      ["2026-12-10", "easy", 5, 0],
      ["2026-12-11", "easy", 5, 0],
      ["2026-12-12", "easy", 5, 0],
      ["2026-12-13", "long", 13, 0],
    ]);
  });

  it("sizes the workout by its intense part, 15% of the week, with a warm-up and cool-down that grow with it", () => {
    const workout = (km: number) => generateWeek(monday, km, 4).find((a) => a.name === "Workout")!;
    expect([workout(20).distance, workout(20).intenseDistance]).toEqual([5, 3]); // 1 km each side
    expect([workout(40).distance, workout(40).intenseDistance]).toEqual([9, 6]); // 1.5 km each side
    expect([workout(70).distance, workout(70).intenseDistance]).toEqual([14, 10]); // 2 km each side
  });

  it("keeps a tiny week's warm-up and cool-down no longer than the intense part", () => {
    const workout = generateWeek(monday, 4, 4).find((a) => a.name === "Workout")!;
    expect([workout.distance, workout.intenseDistance]).toEqual([1.5, 0.5]);
  });

  it("builds a 2-run week with no workout", () => {
    expect(summary(generateWeek(monday, 30, 2))).toEqual([
      ["2026-12-09", "easy", 14, 0],
      ["2026-12-13", "long", 16, 0],
    ]);
  });

  it("rounds runs of 8 km or more down to whole km, giving the spare to a 7.5 km run first", () => {
    // before rounding: 7.5, 5, 6.5, 10.5
    expect(summary(generateWeek(monday, 29.5, 4)).map(([, , d]) => d)).toEqual([8, 5, 6.5, 10]);
  });

  it("otherwise gives the spare to the shortest run it makes whole", () => {
    // before rounding: 5.5, 4.5, 5.5, 8.5
    expect(summary(generateWeek(monday, 24, 4)).map(([, , d]) => d)).toEqual([5.5, 5, 5.5, 8]);
  });

  it("gives the spare to the shortest run when every run is 8 km or more", () => {
    // before rounding: 11, 8, 9.5, 15
    expect(summary(generateWeek(monday, 43.5, 4)).map(([, , d]) => d)).toEqual([11, 8.5, 9, 15]);
  });

  it("puts a single run on Sunday at the full target", () => {
    expect(summary(generateWeek(monday, 10, 1))).toEqual([["2026-12-13", "long", 10, 0]]);
  });

  it("rounds the target to 0.5 km", () => {
    expect(total(generateWeek(monday, 37.3, 4))).toBe(37.5);
  });

  it("names runs and gives each a new id", () => {
    const week = generateWeek(monday, 40, 4, counter());
    expect(week.map((a) => [a.id, a.name])).toEqual([
      ["g1", "Medium run"],
      ["g2", "Easy run"],
      ["g3", "Workout"],
      ["g4", "Long run"],
    ]);
  });

  it.each(RUN_COUNTS)("with %i runs, adds up to the target in 0.5 km steps, whole km from 8 km, with the long run longest", (runs) => {
    for (const target of [3, 12, 18, 33.5, 47, 80]) {
      const week = generateWeek(monday, target, runs);
      expect(week).toHaveLength(runs);
      expect(total(week)).toBe(target);
      expect(week.every((a) => a.distance > 0 && Number.isInteger(a.distance * 2))).toBe(true);
      expect(week.every((a) => a.intenseDistance <= a.distance && Number.isInteger(a.intenseDistance * 2))).toBe(true);
      const hasShortRun = week.some((a) => a.distance < 8);
      expect(!hasShortRun || week.every((a) => a.distance < 8 || Number.isInteger(a.distance))).toBe(true);
      const long = week.find((a) => a.name === "Long run")!;
      expect(week.every((a) => a.distance <= long.distance)).toBe(true);
    }
  });
});
