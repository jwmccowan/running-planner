import { describe, expect, it } from "vitest";
import { bigSteps } from "./big-steps";
import { blockInfos } from "./blocks";
import { computeWeekSummaries } from "./calculations";
import {
  againstAnswer,
  bigStepsAnswer,
  blockSpans,
  blocksAnswer,
  easyAnswer,
  isRaceWeek,
  loadAnswer,
  longRunAnswer,
  longestRace,
  mixAnswer,
  peakLongRunWeek,
  peakWeek,
  ranAnswer,
} from "./insights";
import type { Activity, RunType } from "./types";
import { weekState } from "./week-state";

const run = (date: string, distance: number, runType: RunType = "easy", extra: Partial<Activity> = {}): Activity =>
  ({ id: `${date}-${distance}-${runType}`, name: "Run", date, distance, intenseDistance: 0, type: "run", runType, ...extra }) as Activity;

// 4 weeks from Mon 2026-12-07, each with an easy run on Tuesday and a long run on Sunday, after 4 weeks of 20 km
const START = "2026-12-07";
const weekly = (long: [number, number, number, number]) => [
  run("2026-12-08", 10),
  run("2026-12-13", long[0], "long"),
  run("2026-12-15", 10),
  run("2026-12-20", long[1], "long"),
  run("2026-12-22", 10),
  run("2026-12-27", long[2], "long"),
  run("2026-12-29", 10),
  run("2027-01-03", long[3], "long"),
];
const summariesOf = (activities: Activity[]) => computeWeekSummaries(activities, START, 4, [20, 20, 20, 20], 10);

describe("ranAnswer", () => {
  it("gives the plan's total before anything's logged", () => {
    expect(ranAnswer(summariesOf(weekly([10, 11, 12, 12])), null)).toEqual({
      label: "Planned",
      figure: "85 km",
      rest: "over 4 weeks · nothing marked done yet",
    });
  });

  it("gives what was run of what was planned, and the week lighter weeks made the biggest step", () => {
    const activities = weekly([10, 10, 10, 15]).map((a, i) =>
      i < 2 ? { ...a, status: "completed" as const, actual: { distance: 0, intenseDistance: 0 } } : a
    );
    const answer = ranAnswer(summariesOf(activities), 1);
    expect(answer).toMatchObject({ label: "Ran", figure: "0 km" });
    expect(answer.rest).toBe("of 20 km planned so far · lighter weeks made 3 later weeks bigger steps, most in week 4");
  });
});

describe("blocksAnswer", () => {
  it("compares the first block's average week with the last's, and names any lighter than the one before", () => {
    const summaries = summariesOf(weekly([10, 14, 10, 10]));
    const spans = blockSpans(summaries, blockInfos(summaries, ["2026-12-14", "2026-12-21"]));
    expect(spans.map((b) => [b.start, b.end])).toEqual([[0, 0], [1, 1], [2, 3]]);
    expect(blocksAnswer(spans)).toEqual({
      label: "Average week",
      figure: "20 → 20 km",
      rest: "block 1 to block 3 · block 3 lighter than the one before",
    });
  });

  it("asks for block bars when there's only one block", () => {
    const summaries = summariesOf(weekly([10, 10, 10, 10]));
    expect(blocksAnswer(blockSpans(summaries, blockInfos(summaries, [])))).toMatchObject({ label: "One block", figure: "20 km" });
  });
});

describe("bigStepsAnswer", () => {
  it("says how many and in which weeks, or none", () => {
    expect(bigStepsAnswer([]).figure).toBe("None");
    const steps = bigSteps(summariesOf(weekly([10, 10, 20, 10])));
    expect(bigStepsAnswer(steps)).toEqual({ label: "Big steps", figure: "2", rest: "in week 3 · 2 of them much bigger" });
  });
});

describe("againstAnswer", () => {
  const summaries = summariesOf(weekly([10, 10, 20, 10]));
  const states = summaries.map((s, i) => weekState(s, i, "2026-12-16", 1));

  it("gives this week's percentage and the big steps ahead while the plan is under way", () => {
    expect(againstAnswer(summaries, states, 1)).toEqual({
      label: "This week",
      figure: "100%",
      rest: "of your 4-week average, inside your range · big steps ahead in week 3",
    });
  });

  it("otherwise counts the weeks inside the range", () => {
    expect(againstAnswer(summaries, states, null)).toEqual({
      label: "Inside your range",
      figure: "3 of 4 weeks",
      rest: "above it in week 3",
    });
  });
});

describe("long run", () => {
  const activities = [...weekly([10, 12, 14, 10]), run("2027-01-02", 21.1, "race")];
  const summaries = summariesOf(activities);
  const raceWeeks = summaries.map((s) => isRaceWeek(s, activities.filter((a) => a.date >= s.startDate && a.date <= s.endDate)));

  it("leaves race weeks out of the peak the long runs build to", () => {
    expect(raceWeeks).toEqual([false, false, false, true]);
    expect(peakLongRunWeek(summaries, raceWeeks)).toBe(2);
    expect(longestRace(activities)?.distance).toBe(21.1);
  });

  it("gives this week's long run and where it builds to, or the longest and then the race", () => {
    const race = longestRace(activities);
    expect(longRunAnswer(summaries, 0, 2, race)).toEqual({
      label: "This week",
      figure: "10 km",
      rest: "builds to 14 km by week 3 · big steps in weeks 2 and 3",
    });
    expect(longRunAnswer(summaries, null, 2, race)).toEqual({
      label: "Longest",
      figure: "14 km",
      rest: "week 3 · then the 21.1 km race · big steps in weeks 2 and 3",
    });
  });
});

describe("easyAnswer and mixAnswer", () => {
  it("gives percent easy across the plan, and the weeks under the target", () => {
    const activities = [...weekly([10, 10, 10, 10]), run("2026-12-10", 8, "workout", { intenseDistance: 6 })];
    expect(easyAnswer(summariesOf(activities))).toEqual({
      label: "Easy across the plan",
      figure: "93%",
      rest: "under the 80% target in 1 week",
    });
  });

  it("gives long runs' share of all distance, and races only when there are any", () => {
    expect(mixAnswer(summariesOf(weekly([10, 10, 10, 10])))).toEqual({
      label: "Long runs",
      figure: "50%",
      rest: "of all distance · easy runs 50%, workouts 0%",
    });
  });
});

describe("loadAnswer", () => {
  const summaries = summariesOf(weekly([10, 10, 20, 10]));

  it("gives the peak week and the big steps before and after the plan", () => {
    expect(peakWeek(summaries)).toBe(2);
    expect(loadAnswer(summaries, null)).toEqual({ label: "Peak week", figure: "30 km", rest: "week 3 · big steps in week 3" });
  });

  it("gives this week, its level and what's been run while the plan is under way", () => {
    expect(loadAnswer(summaries, 0)).toEqual({
      label: "This week",
      figure: "20 km",
      rest: "inside your range · 0 km run so far · peaks at 30 km in week 3 · big steps in week 3",
    });
  });
});
