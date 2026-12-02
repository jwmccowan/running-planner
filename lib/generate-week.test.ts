import { describe, expect, it } from "vitest";
import {
  generateWeek,
  longRunCap,
  previousLongestForWeek,
  RUN_COUNTS,
  suggestedWeekTarget,
} from "./generate-week";
import type { Activity } from "./types";

const monday = "2026-12-07";

function counter() {
  let n = 0;
  return () => `g${++n}`;
}

const summary = (activities: Activity[]) =>
  activities.map((a) => [a.date, a.type === "run" ? a.runType : a.type, a.distance, a.intenseDistance]);

const total = (activities: Activity[]) => activities.reduce((sum, a) => sum + a.distance, 0);

describe("suggestedWeekTarget", () => {
  it("is 1.15× chronic distance, rounded to 0.5 km", () => {
    expect(suggestedWeekTarget(30)).toBe(34.5);
    expect(suggestedWeekTarget(41)).toBe(47);
  });
});

describe("previousLongestForWeek", () => {
  const run = (date: string, distance: number, status?: "missed"): Activity => ({
    id: `${date}-${distance}`,
    name: "Run",
    date,
    distance,
    intenseDistance: 0,
    type: "run",
    runType: "easy",
    status,
  });
  // Plan starts Mon 2026-12-07; the week of 2027-01-18 ends Sun 2027-01-24, whose window starts 2026-12-13
  const planStart = "2026-12-07";

  it("is the longest run in the 6 weeks before the week's Sunday, ignoring the week itself", () => {
    const activities = [run("2026-12-12", 30), run("2026-12-13", 14), run("2027-01-17", 12), run("2027-01-18", 20)];
    expect(previousLongestForWeek(activities, "2027-01-18", planStart, null)).toBe(14);
  });

  it("ignores missed runs", () => {
    expect(previousLongestForWeek([run("2027-01-10", 20, "missed"), run("2027-01-11", 9)], "2027-01-18", planStart, null)).toBe(9);
  });

  it("uses the prior longest run when the window reaches before the plan", () => {
    expect(previousLongestForWeek([run("2026-12-08", 9)], "2026-12-14", planStart, 12)).toBe(12);
    expect(previousLongestForWeek([], "2027-01-18", planStart, 12)).toBeNull();
  });
});

describe("longRunCap", () => {
  it("allows 10% over the previous longest, rounded down to 0.5 km", () => {
    expect(longRunCap(14)).toBe(15);
    expect(longRunCap(10)).toBe(11);
  });

  it("allows at least 0.5 km and at most 2 km more", () => {
    expect(longRunCap(3)).toBe(3.5);
    expect(longRunCap(30)).toBe(32);
  });
});

describe("generateWeek", () => {
  it("builds a 5-run week: long, second, workout and easy runs on their days", () => {
    expect(summary(generateWeek(monday, 40, 5, 14))).toEqual([
      ["2026-12-08", "easy", 6, 0],
      ["2026-12-09", "workout", 8, 4],
      ["2026-12-11", "easy", 8, 0],
      ["2026-12-12", "easy", 6, 0],
      ["2026-12-13", "long", 12, 0],
    ]);
  });

  it("caps the long run and gives the rest to the easy runs", () => {
    expect(summary(generateWeek(monday, 40, 5, 10))).toEqual([
      ["2026-12-08", "easy", 7, 0],
      ["2026-12-09", "workout", 8, 4],
      ["2026-12-11", "easy", 7, 0],
      ["2026-12-12", "easy", 7, 0],
      ["2026-12-13", "long", 11, 0],
    ]);
  });

  it("splits evenly when the cap would leave an easy run longer than the long run", () => {
    expect(summary(generateWeek(monday, 30, 2, 10))).toEqual([
      ["2026-12-09", "easy", 15, 0],
      ["2026-12-13", "long", 15, 0],
    ]);
  });

  it("builds a 3-run week with no second run", () => {
    expect(summary(generateWeek(monday, 30, 3, null))).toEqual([
      ["2026-12-09", "workout", 6, 3],
      ["2026-12-11", "easy", 10.5, 0],
      ["2026-12-13", "long", 13.5, 0],
    ]);
  });

  it("puts a single run on Sunday at the full target, ignoring the cap", () => {
    expect(summary(generateWeek(monday, 10, 1, 5))).toEqual([["2026-12-13", "long", 10, 0]]);
  });

  it("keeps warm-up and cool-down between 1 and 2 km each", () => {
    const workout = (target: number) => generateWeek(monday, target, 4, null).find((a) => a.name === "Workout")!;
    expect([workout(10).distance, workout(10).intenseDistance]).toEqual([3, 1]);
    expect([workout(100).distance, workout(100).intenseDistance]).toEqual([14, 10]);
  });

  it("rounds the target to 0.5 km", () => {
    expect(total(generateWeek(monday, 37.3, 4, null))).toBe(37.5);
  });

  it("names runs and gives each a new id", () => {
    const week = generateWeek(monday, 40, 4, null, counter());
    expect(week.map((a) => [a.id, a.name])).toEqual([
      ["g1", "Easy run"],
      ["g2", "Workout"],
      ["g3", "Easy run"],
      ["g4", "Long run"],
    ]);
  });

  it.each(RUN_COUNTS)("with %i runs, adds up to the target in 0.5 km steps with the long run longest", (runs) => {
    for (const target of [20, 33.5, 47, 80]) {
      for (const previousLongest of [null, 8, 20]) {
        const week = generateWeek(monday, target, runs, previousLongest);
        expect(week).toHaveLength(runs);
        expect(total(week)).toBe(target);
        expect(week.every((a) => a.distance > 0 && Number.isInteger(a.distance * 2))).toBe(true);
        const long = week.find((a) => a.type === "run" && a.runType === "long")!;
        expect(week.every((a) => a.distance <= long.distance)).toBe(true);
      }
    }
  });
});
