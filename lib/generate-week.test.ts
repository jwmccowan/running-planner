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
  it("matches a hand-made 3-run build", () => {
    const weeks = [12, 13, 14, 15.5].map((km) => summary(generateWeek(monday, km, 3)).map(([, , d, i]) => [d, i]));
    // [workout, intense], [easy], [long]
    expect(weeks).toEqual([
      [[3, 1], [4, 0], [5, 0]],
      [[3, 1], [4.5, 0], [5.5, 0]],
      [[3.5, 1.5], [4.5, 0], [6, 0]],
      [[4, 2], [5, 0], [6.5, 0]],
    ]);
  });

  it("matches a hand-made 4-run week", () => {
    expect(summary(generateWeek(monday, 46, 4))).toEqual([
      ["2026-12-08", "easy", 11, 0],
      ["2026-12-10", "easy", 9, 0],
      ["2026-12-11", "workout", 10, 7],
      ["2026-12-13", "long", 16, 0],
    ]);
  });

  it("matches a hand-made 5-run week", () => {
    expect(summary(generateWeek(monday, 54, 5))).toEqual([
      ["2026-12-08", "easy", 10, 0],
      ["2026-12-09", "workout", 10, 7],
      ["2026-12-11", "easy", 10, 0],
      ["2026-12-12", "easy", 8, 0],
      ["2026-12-13", "long", 16, 0],
    ]);
  });

  it("grows the warm-up and cool-down with the workout", () => {
    const intense = (km: number) => generateWeek(monday, km, 4).find((a) => a.name === "Workout")!.intenseDistance;
    expect(intense(20)).toBe(2.5); // 4.5 km workout, 1 km each side
    expect(intense(40)).toBe(6); // 9 km, 1.5 km each side
    expect(intense(60)).toBe(9); // 13 km, 2 km each side
  });

  it("builds a 2-run week with no workout", () => {
    expect(summary(generateWeek(monday, 30, 2))).toEqual([
      ["2026-12-09", "easy", 14, 0],
      ["2026-12-13", "long", 16, 0],
    ]);
  });

  it("rounds runs of 8 km or more down to whole km, giving the spare to a 7.5 km run first", () => {
    // by shares: 6, 7.5, 9.5
    expect(summary(generateWeek(monday, 23, 3)).map(([, , d]) => d)).toEqual([6, 8, 9]);
  });

  it("otherwise gives the spare to the shortest run it makes whole", () => {
    // by shares: 6, 5, 5.5, 8.5
    expect(summary(generateWeek(monday, 25, 4)).map(([, , d]) => d)).toEqual([6, 5, 6, 8]);
  });

  it("gives the spare to the shortest run when every run is 8 km or more", () => {
    // by shares: 12, 9.5, 11, 17.5
    expect(summary(generateWeek(monday, 50, 4)).map(([, , d]) => d)).toEqual([12, 10, 11, 17]);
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
      ["g1", "Easy run"],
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
      expect(week.every((a) => a.intenseDistance <= a.distance)).toBe(true);
      const hasShortRun = week.some((a) => a.distance < 8);
      expect(!hasShortRun || week.every((a) => a.distance < 8 || Number.isInteger(a.distance))).toBe(true);
      const long = week.find((a) => a.name === "Long run")!;
      expect(week.every((a) => a.distance <= long.distance)).toBe(true);
    }
  });
});
