import { describe, expect, it } from "vitest";
import {
  computeWeekStats,
  computeWeekSummaries,
  groupActivitiesByWeek,
  groupActivitiesByDate,
  longRunChecks,
} from "./calculations";
import type { Activity } from "./types";

function run(date: string, distance: number, intenseDistance = 0): Activity {
  return {
    id: `${date}-${distance}`,
    name: `${distance}km run`,
    date,
    distance,
    intenseDistance,
    type: "run",
    runType: "easy",
  };
}

function gym(date: string): Activity {
  return {
    id: `${date}-gym`,
    name: "Gym",
    date,
    distance: 0,
    intenseDistance: 0,
    type: "gym",
  };
}

describe("computeWeekStats", () => {
  it("sums distance for runs in the given week", () => {
    const activities = [
      run("2025-03-03", 6), // Monday
      run("2025-03-05", 4), // Wednesday
      run("2025-03-08", 8), // Saturday
    ];
    const stats = computeWeekStats(activities, "2025-03-03");
    expect(stats.acuteDistance).toBe(18);
    expect(stats.longestRun).toBe(8);
  });

  it("counts what was run for done runs and the plan for the rest", () => {
    const activities: Activity[] = [
      { ...run("2025-03-04", 8, 2), status: "completed", actual: { distance: 7, intenseDistance: 1 } },
      run("2025-03-06", 10, 4),
    ];
    const stats = computeWeekStats(activities, "2025-03-03");
    expect(stats).toMatchObject({ acuteDistance: 17, intenseDistance: 5, longestRun: 10 });
  });

  it("totals the plan and what was run, missed runs included in the plan", () => {
    const activities: Activity[] = [
      { ...run("2025-03-04", 8), status: "completed", actual: { distance: 7, intenseDistance: 0 } },
      { ...run("2025-03-05", 6), status: "missed" },
      run("2025-03-06", 10),
      gym("2025-03-07"),
    ];
    expect(computeWeekStats(activities, "2025-03-03")).toMatchObject({
      acuteDistance: 17,
      plannedDistance: 24,
      ranDistance: 7,
      loggedRuns: 2,
    });
  });

  it("excludes gym activities from volume", () => {
    const activities = [
      run("2025-03-03", 6),
      gym("2025-03-04"),
    ];
    const stats = computeWeekStats(activities, "2025-03-03");
    expect(stats.acuteDistance).toBe(6);
  });

  it("calculates intense and easy distance", () => {
    const activities = [
      run("2025-03-03", 8, 4), // 8km with 4km intense
      run("2025-03-05", 5, 0), // 5km easy
    ];
    const stats = computeWeekStats(activities, "2025-03-03");
    expect(stats.intenseDistance).toBe(4);
    expect(stats.easyDistance).toBe(9);
    expect(stats.percentEasy).toBeCloseTo(69.23, 1);
  });

  it("returns 100% easy when no runs exist", () => {
    const stats = computeWeekStats([], "2025-03-03");
    expect(stats.percentEasy).toBe(100);
    expect(stats.longestRun).toBe(0);
  });

  it("excludes activities outside the week", () => {
    const activities = [
      run("2025-03-02", 10), // Sunday before
      run("2025-03-03", 6),  // Monday (in week)
      run("2025-03-10", 10), // Monday after
    ];
    const stats = computeWeekStats(activities, "2025-03-03");
    expect(stats.acuteDistance).toBe(6);
  });
});

describe("computeWeekSummaries", () => {
  it("computes chronic distance as average of previous weeks", () => {
    // 4 weeks of data: 10, 12, 14, 16
    const activities = [
      run("2025-03-03", 10), // week 1
      run("2025-03-10", 12), // week 2
      run("2025-03-17", 14), // week 3
      run("2025-03-24", 16), // week 4
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 4);
    expect(summaries).toHaveLength(4);

    // Week 4: chronic = avg of weeks 1-3 = (10+12+14)/3
    expect(summaries[3].chronicDistance).toBeCloseTo(12, 1);
  });

  it("computes ideal acute range from chronic distance", () => {
    const activities = [
      run("2025-03-03", 10),
      run("2025-03-10", 10),
      run("2025-03-17", 10),
      run("2025-03-24", 10),
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 4);
    // Week 4: chronic = 10, range = [8, 13]
    expect(summaries[3].idealAcuteRange?.[0]).toBeCloseTo(8, 1);
    expect(summaries[3].idealAcuteRange?.[1]).toBeCloseTo(13, 1);
  });

  it("computes week-over-week change", () => {
    const activities = [
      run("2025-03-03", 10), // week 1
      run("2025-03-10", 12), // week 2: +20%
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 2);
    expect(summaries[0].weekOverWeekChange).toBeNull();
    expect(summaries[1].weekOverWeekChange).toBeCloseTo(20, 1);
  });

  it("computes longest run vs previous week", () => {
    const activities = [
      run("2025-03-03", 5),
      run("2025-03-04", 8), // longest = 8
      run("2025-03-10", 6),
      run("2025-03-11", 10), // longest = 10
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 2);
    expect(summaries[1].longestRunVsPrevWeek).toBe(2);
  });

  it("returns empty array for zero weeks", () => {
    expect(computeWeekSummaries([], "2025-03-03", 0)).toEqual([]);
  });

  it("includes weeks with no activities", () => {
    const activities = [run("2025-03-10", 10)]; // week 2 only
    const summaries = computeWeekSummaries(activities, "2025-03-03", 3);
    expect(summaries.map((s) => s.startDate)).toEqual(["2025-03-03", "2025-03-10", "2025-03-17"]);
    expect(summaries.map((s) => s.acuteDistance)).toEqual([0, 10, 0]);
  });

  it("ignores activities outside the plan's weeks", () => {
    const activities = [
      run("2025-02-24", 99), // before start
      run("2025-03-03", 10),
      run("2025-03-10", 99), // after last week
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 1);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].acuteDistance).toBe(10);
  });

  it("has no chronic distance, range or change for a first week with no prior data", () => {
    const activities = [run("2025-03-03", 15)];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 1);
    expect(summaries[0]).toMatchObject({
      chronicDistance: null,
      chronicWeeks: 0,
      idealAcuteRange: null,
      acuteVsChronicChange: null,
    });
  });

  it("averages whatever earlier weeks exist and records how many", () => {
    const activities = [run("2025-03-03", 10), run("2025-03-10", 20), run("2025-03-17", 30)];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 3);
    expect(summaries.map((s) => [s.chronicDistance, s.chronicWeeks])).toEqual([
      [null, 0],
      [10, 1],
      [15, 2],
    ]);
  });

  it("counts prior weeks toward the history", () => {
    const summaries = computeWeekSummaries([run("2025-03-03", 20)], "2025-03-03", 1, [12, 14]);
    expect(summaries[0]).toMatchObject({ chronicDistance: 13, chronicWeeks: 2 });
  });

  it("uses priorWeeklyDistances for early chronic calculations", () => {
    const activities = [
      run("2025-03-03", 20), // week 1
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 1, [10, 12, 14, 16]);
    // chronic = avg of prior 4 weeks = (10+12+14+16)/4 = 13
    expect(summaries[0].chronicDistance).toBeCloseTo(13, 1);
  });

  it("blends prior and plan weeks for chronic calculation", () => {
    const activities = [
      run("2025-03-03", 20), // week 1
      run("2025-03-10", 22), // week 2
    ];
    const summaries = computeWeekSummaries(activities, "2025-03-03", 2, [10, 12, 14, 16]);
    // week 2 chronic = avg of [12, 14, 16, 20] = 15.5
    expect(summaries[1].chronicDistance).toBeCloseTo(15.5, 1);
  });
});

describe("computeWeekSummaries longestRunCheck", () => {
  it("checks each week's longest run, using the prior longest run early on", () => {
    const activities = [run("2025-03-04", 8), run("2025-03-09", 16), run("2025-03-16", 18)];
    const [first, second] = computeWeekSummaries(activities, "2025-03-03", 2, [], 15);
    expect(first.longestRunCheck).toMatchObject({ previousLongest: 15, level: "ok" });
    expect(second.longestRunCheck).toMatchObject({ previousLongest: 16, level: "warning" });
  });

  it("is null when the longest run has nothing to compare with", () => {
    const [first] = computeWeekSummaries([run("2025-03-09", 16)], "2025-03-03", 1);
    expect(first.longestRunCheck).toBeNull();
  });
});

describe("longRunChecks", () => {
  // Plan starts Monday 2025-03-03
  const start = "2025-03-03";

  it("compares each run with the longest run before it in the previous 6 weeks", () => {
    const checks = longRunChecks([run("2025-03-04", 10), run("2025-03-09", 11.5), run("2025-03-16", 15.5)], start);
    expect(checks.has("2025-03-04-10")).toBe(false); // nothing earlier to compare with
    expect(checks.get("2025-03-09-11.5")).toMatchObject({ previousLongest: 10, level: "warning" });
    expect(checks.get("2025-03-09-11.5")?.increasePercent).toBeCloseTo(15);
    expect(checks.get("2025-03-16-15.5")).toMatchObject({ previousLongest: 11.5, level: "alert" });
  });

  it("warns above 10% and alerts above 30%, but not at exactly those", () => {
    const level = (distance: number) =>
      longRunChecks([run("2025-03-04", 10), run("2025-03-09", distance)], start).get(`2025-03-09-${distance}`)?.level;
    expect(level(9)).toBe("ok");
    expect(level(11)).toBe("ok");
    expect(level(11.1)).toBe("warning");
    expect(level(11.5)).toBe("warning");
    expect(level(13)).toBe("warning");
    expect(level(13.1)).toBe("alert");
  });

  it("doesn't flag an increase of 1 km or less, however big in percent", () => {
    const level = (distance: number) =>
      longRunChecks([run("2025-03-04", 4.5), run("2025-03-09", distance)], start).get(`2025-03-09-${distance}`)?.level;
    expect(level(5)).toBe("ok"); // +11%
    expect(level(5.5)).toBe("ok"); // +22%
    expect(level(5.6)).toBe("warning");
    expect(level(6)).toBe("alert");
  });

  it("forgets runs more than 6 weeks before", () => {
    // 42 days before 2025-04-15 is 2025-03-04, so the 20 km on 2025-03-03 is outside the window
    const checks = longRunChecks([run("2025-03-03", 20), run("2025-03-04", 10), run("2025-04-15", 11)], start);
    expect(checks.get("2025-04-15-11")).toMatchObject({ previousLongest: 10, level: "ok" });
  });

  it("only looks at earlier days, not other runs on the same day", () => {
    const checks = longRunChecks([run("2025-03-04", 10), run("2025-03-05", 8), { ...run("2025-03-05", 20), id: "pm" }], start);
    expect(checks.get("pm")).toMatchObject({ previousLongest: 10, level: "alert" });
  });

  it("compares done runs by the distance run", () => {
    const activities: Activity[] = [
      { ...run("2025-03-04", 10), status: "completed", actual: { distance: 14, intenseDistance: 0 } },
      { ...run("2025-03-09", 12), status: "completed", actual: { distance: 15, intenseDistance: 0 } },
    ];
    expect(longRunChecks(activities, start).get("2025-03-09-12")).toMatchObject({ previousLongest: 14, level: "ok" });
  });

  it("ignores missed runs, gym sessions and zero-distance runs", () => {
    const activities: Activity[] = [
      run("2025-03-04", 10),
      { ...run("2025-03-05", 30), status: "missed" },
      gym("2025-03-06"),
      run("2025-03-07", 0),
      run("2025-03-09", 10.5),
    ];
    const checks = longRunChecks(activities, start);
    expect(checks.get("2025-03-09-10.5")).toMatchObject({ previousLongest: 10, level: "ok" });
    expect(checks.has("2025-03-05-30")).toBe(false);
    expect(checks.has("2025-03-07-0")).toBe(false);
  });

  it("uses the prior longest run for runs in the plan's first 6 weeks", () => {
    const activities = [run("2025-03-09", 18), run("2025-04-13", 19), run("2025-04-14", 20)];
    const checks = longRunChecks(activities, start, 20);
    expect(checks.get("2025-03-09-18")).toMatchObject({ previousLongest: 20, level: "ok" });
    expect(checks.get("2025-04-13-19")).toMatchObject({ previousLongest: 20, level: "ok" }); // window starts 2025-03-02
    expect(checks.get("2025-04-14-20")).toMatchObject({ previousLongest: 19, level: "ok" }); // window starts 2025-03-03
  });

  it("without a prior longest run, the first run has no check", () => {
    expect(longRunChecks([run("2025-03-09", 18)], start).size).toBe(0);
    expect(longRunChecks([run("2025-03-09", 18)], start, 0).size).toBe(0);
  });
});

describe("groupActivitiesByWeek", () => {
  it("groups activities by their week start (Monday)", () => {
    const activities = [
      run("2025-03-03", 5), // Monday
      run("2025-03-06", 8), // Thursday same week
      run("2025-03-10", 6), // Monday next week
    ];
    const groups = groupActivitiesByWeek(activities);
    expect(groups.size).toBe(2);
    expect(groups.get("2025-03-03")).toHaveLength(2);
    expect(groups.get("2025-03-10")).toHaveLength(1);
  });

  it("handles Sunday as part of the preceding Monday's week", () => {
    const activities = [
      run("2025-03-09", 10), // Sunday belongs to week of March 3
    ];
    const groups = groupActivitiesByWeek(activities);
    expect(groups.get("2025-03-03")).toHaveLength(1);
  });
});

describe("groupActivitiesByDate", () => {
  it("groups activities by date", () => {
    const activities = [
      run("2025-03-03", 5),
      gym("2025-03-03"),
      run("2025-03-04", 6),
    ];
    const groups = groupActivitiesByDate(activities);
    expect(groups.get("2025-03-03")).toHaveLength(2);
    expect(groups.get("2025-03-04")).toHaveLength(1);
  });
});
