import { describe, expect, it } from "vitest";
import {
  asPlannedPercent,
  bigSteps,
  bigStepText,
  biggerThanPlanned,
  longRunFit,
  missedRunEffects,
  missedRunEffectText,
  roundDownHalf,
} from "./big-steps";
import { computeWeekSummaries } from "./calculations";
import type { Activity } from "./types";

let ids = 0;
function run(date: string, distance: number, extra: Partial<Activity> = {}): Activity {
  return { id: `r${++ids}`, name: "Easy run", date, distance, intenseDistance: 0, type: "run", runType: "easy", ...extra } as Activity;
}

// Mondays from 2027-01-04
const MON = ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08"];
const SUN = ["2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31", "2027-02-07", "2027-02-14"];

describe("roundDownHalf", () => {
  it("rounds down to the nearest 0.5 km, so the fit is never over", () => {
    expect(roundDownHalf(49.4)).toBe(49);
    expect(roundDownHalf(49.5)).toBe(49.5);
    expect(roundDownHalf(37.1)).toBe(37);
  });
});

describe("longRunFit", () => {
  it("is 10% on the longest run, or 1 km on short ones", () => {
    expect(longRunFit(16)).toBe(17.5);
    expect(longRunFit(6)).toBe(7);
  });
});

describe("bigSteps", () => {
  it("lists weeks above the range and long runs that jump, with what fits", () => {
    const activities = [run(MON[0], 10), run(MON[1], 11), run("2027-01-13", 11), run("2027-01-15", 12), run(SUN[1], 18, { runType: "long" })];
    const summaries = computeWeekSummaries(activities, MON[0], 2, [38, 38, 38], 16);
    const steps = bigSteps(summaries);
    expect(steps.map((s) => [s.kind, s.week, s.level])).toEqual([
      ["week", 2, "alert"],
      ["long", 2, "warning"],
    ]);
    const long = bigStepText(steps[1]);
    expect(long.title).toBe("Week 2 · long run 18 km, a big step");
    expect(long.fit).toBe("17.5 km keeps it within 10%.");
  });

  it("gives the week's percentage of its average and the distance that keeps it in range", () => {
    const summaries = computeWeekSummaries([run(MON[0], 52)], MON[0], 1, [38, 38, 38, 38]);
    const [step] = bigSteps(summaries);
    expect(bigStepText(step)).toEqual({
      title: "Week 1 · 52 km, a big step",
      detail: "137% of your 4-week average, 2.6 km above your range (up to 49.4 km).",
      fit: "49 km keeps it within your range.",
    });
  });

  it("doesn't flag races", () => {
    const activities = [run(MON[0], 10, { runType: "long" }), run(SUN[1], 21.1, { runType: "race" })];
    const summaries = computeWeekSummaries(activities, MON[0], 2, [10], 10);
    expect(summaries[1].longestRunCheck).toBeNull();
    expect(bigSteps(summaries).filter((s) => s.kind === "long")).toEqual([]);
  });
});

describe("missed runs", () => {
  // Four steady weeks, then a fifth that's a step up as planned but inside the range
  function plan(missedInWeek4: boolean): Activity[] {
    return [
      run(MON[0], 30),
      run(MON[1], 30),
      run(MON[2], 30),
      run(MON[3], 18, { status: "completed" }),
      run(SUN[3], 12, missedInWeek4 ? { status: "missed" } : { status: "completed" }),
      run(MON[4], 36),
    ];
  }

  it("averages the weeks as planned next to what was run", () => {
    const summaries = computeWeekSummaries(plan(true), MON[0], 5, [30, 30, 30, 30]);
    expect(summaries[4].chronicDistance).toBe(27);
    expect(summaries[4].plannedChronicDistance).toBe(30);
    const steady = computeWeekSummaries(plan(false), MON[0], 5, [30, 30, 30, 30]);
    expect(steady[4].plannedChronicDistance).toBe(steady[4].chronicDistance);
  });

  it("says once, in the week of the missed run, which later weeks it makes bigger steps", () => {
    const activities = plan(true);
    const summaries = computeWeekSummaries(activities, MON[0], 5, [30, 30, 30, 30]);
    expect(biggerThanPlanned(summaries[4])).toBe(true);
    const effects = missedRunEffects(summaries, activities);
    expect(effects.map((e) => [e.week, e.affected.map((a) => a.week)])).toEqual([[4, [5]]]);
    expect(missedRunEffectText(effects[0])).toBe(
      "Sunday's 12 km missed. Week 5 is now 133% of its 4-week average (120% as planned): a big step. 35 km keeps it within your range."
    );
    const [step] = bigSteps(summaries);
    expect(bigStepText(step).detail).toContain("Recent weeks were 12 km lighter than planned; as planned it was 120%.");
  });

  it("says nothing when the missed run doesn't change a later week", () => {
    const activities = [...plan(true).slice(0, 5), run(MON[4], 30)];
    const summaries = computeWeekSummaries(activities, MON[0], 5, [30, 30, 30, 30]);
    expect(missedRunEffects(summaries, activities)).toEqual([]);
  });
});

describe("asPlannedPercent", () => {
  const week = (chronicDistance: number, plannedChronicDistance: number) =>
    ({ acuteDistance: 30, chronicDistance, plannedChronicDistance }) as Parameters<typeof asPlannedPercent>[0];

  it("gives the week as planned when lighter weeks before made it 5 points bigger or more", () => {
    expect(asPlannedPercent(week(24, 25))).toBe(120);
    expect(asPlannedPercent(week(24.5, 25))).toBeNull();
    expect(asPlannedPercent(week(25, 24))).toBeNull();
  });
});
