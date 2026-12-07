import { countedDistances } from "./actuals";
import { config } from "./config";
import { addDays, mondayOf } from "./dates";
import { isRun, type Activity, type LongRunCheck, type LongRunLevel, type Run, type RunType, type WeekStats, type WeekSummary } from "./types";

function runsOnly(activities: Activity[]): Run[] {
  return activities.filter(isRun);
}

// Runs that count toward load, with what was run for done runs. Missed runs don't count
function countedRuns(activities: Activity[]): Run[] {
  return runsOnly(activities)
    .filter((a) => a.status !== "missed")
    .map((a) => ({ ...a, ...countedDistances(a) }));
}

// Rounding first means exactly +10% (11 km after 10 km) isn't "more than 10%" because of floating point
function longRunLevel(increasePercent: number, increaseKm: number): LongRunLevel {
  const percent = Math.round(increasePercent * 1000) / 1000;
  if (Math.round(increaseKm * 1000) / 1000 <= config.longRunMinFlaggedKm) return "ok";
  if (percent > config.longRunAlertPercent) return "alert";
  if (percent > config.longRunWarningPercent) return "warning";
  return "ok";
}

// Compares each run with the longest run in the lookback window before its date (earlier days only).
// priorLongestRun stands in for the runs before the plan, for runs whose window starts before it.
// Runs with nothing to compare against get no check, and nor do races: a race is the distance it is, so it
// isn't a step to plan around, though it still counts as an earlier run. Keyed by activity id.
export function longRunChecks(
  activities: Activity[],
  planStartDate: string,
  priorLongestRun: number | null = null
): Map<string, LongRunCheck> {
  const runs = countedRuns(activities)
    .filter((r) => r.distance > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const lookbackDays = config.longRunLookbackWeeks * 7;
  const checks = new Map<string, LongRunCheck>();

  runs.forEach((run, i) => {
    const windowStart = addDays(run.date, -lookbackDays);
    let previousLongest = windowStart < planStartDate && priorLongestRun !== null ? priorLongestRun : 0;
    for (let j = i - 1; j >= 0 && runs[j].date >= windowStart; j--) {
      if (runs[j].date < run.date) previousLongest = Math.max(previousLongest, runs[j].distance);
    }
    if (previousLongest <= 0 || (run.type === "run" && run.runType === "race")) return;
    const increasePercent = ((run.distance - previousLongest) / previousLongest) * 100;
    checks.set(run.id, { previousLongest, increasePercent, level: longRunLevel(increasePercent, run.distance - previousLongest) });
  });
  return checks;
}

export function computeWeekStats(
  activities: Activity[],
  weekStart: string
): WeekStats {
  const start = weekStart;
  const end = addDays(weekStart, 6);

  const inWeek = (a: Run) => a.date >= start && a.date <= end;
  const runs = countedRuns(activities).filter(inWeek);
  const allRuns = runsOnly(activities).filter(inWeek);

  const acuteDistance = runs.reduce((sum, r) => sum + r.distance, 0);
  const intenseDistance = runs.reduce((sum, r) => sum + r.intenseDistance, 0);
  const easyDistance = acuteDistance - intenseDistance;
  const percentEasy = acuteDistance > 0 ? (easyDistance / acuteDistance) * 100 : 100;
  const longestRun = runs.length > 0 ? Math.max(...runs.map((r) => r.distance)) : 0;

  const distanceByType: Record<RunType, number> = { easy: 0, long: 0, workout: 0, race: 0 };
  for (const r of runs) if (r.type === "run") distanceByType[r.runType] += r.distance;

  return {
    startDate: start,
    endDate: end,
    acuteDistance,
    distanceByType,
    intenseDistance,
    easyDistance,
    percentEasy,
    longestRun,
    plannedDistance: allRuns.reduce((sum, r) => sum + r.distance, 0),
    ranDistance: allRuns.reduce((sum, r) => sum + (r.actual?.distance ?? 0), 0),
    loggedRuns: allRuns.filter((r) => r.status !== undefined).length,
  };
}

export function computeWeekSummaries(
  activities: Activity[],
  startDate: string,
  weekCount: number,
  priorWeeklyDistances: number[] = [],
  priorLongestRun: number | null = null
): WeekSummary[] {
  const weeks = Array.from({ length: weekCount }, (_, i) => addDays(startDate, i * 7));

  const weekStats = weeks.map((w) => computeWeekStats(activities, w));
  const runChecks = longRunChecks(activities, startDate, priorLongestRun);

  // The check for a week's longest run (the biggest jump, if several runs share that distance)
  function longestRunCheck(stats: WeekStats): LongRunCheck | null {
    const checks = countedRuns(activities)
      .filter((r) => r.date >= stats.startDate && r.date <= stats.endDate && r.distance === stats.longestRun)
      .flatMap((r) => runChecks.get(r.id) ?? []);
    if (checks.length === 0) return null;
    return checks.reduce((worst, c) => (c.increasePercent > worst.increasePercent ? c : worst));
  }

  // Prepend prior distances so early weeks have history for chronic calculation
  const allAcuteDistances = [
    ...priorWeeklyDistances,
    ...weekStats.map((w) => w.acuteDistance),
  ];
  const priorCount = priorWeeklyDistances.length;
  // The same history as if every run had gone to plan, so a missed run's effect on later weeks can be shown
  const allPlannedDistances = [...priorWeeklyDistances, ...weekStats.map((w) => w.plannedDistance)];

  return weekStats.map((stats, i) => {
    const adjustedIndex = priorCount + i;
    const windowStart = Math.max(0, adjustedIndex - config.chronicWeeks);
    const prevDistances = allAcuteDistances.slice(windowStart, adjustedIndex);

    const chronicDistance =
      prevDistances.length > 0
        ? prevDistances.reduce((sum, d) => sum + d, 0) / prevDistances.length
        : null;

    const prevPlanned = allPlannedDistances.slice(windowStart, adjustedIndex);
    const plannedChronicDistance =
      prevPlanned.length > 0 ? prevPlanned.reduce((sum, d) => sum + d, 0) / prevPlanned.length : null;

    const prev = i > 0 ? weekStats[i - 1] : null;

    const prevWeekStats = weekStats.slice(
      Math.max(0, i - config.chronicWeeks),
      i
    );
    const prevLongestRuns = prevWeekStats.map((w) => w.longestRun);
    const avgLongestRun =
      prevLongestRuns.length > 0
        ? prevLongestRuns.reduce((sum, v) => sum + v, 0) /
          prevLongestRuns.length
        : null;

    return {
      ...stats,
      chronicDistance,
      chronicWeeks: prevDistances.length,
      plannedChronicDistance,
      idealAcuteRange:
        chronicDistance === null
          ? null
          : ([chronicDistance * config.acuteRangeLow, chronicDistance * config.acuteRangeHigh] as [number, number]),
      acuteVsChronicChange:
        chronicDistance === null
          ? null
          : chronicDistance > 0
            ? ((stats.acuteDistance - chronicDistance) / chronicDistance) * 100
            : 0,
      weekOverWeekChange:
        prev && prev.acuteDistance > 0
          ? ((stats.acuteDistance - prev.acuteDistance) / prev.acuteDistance) *
            100
          : null,
      longestRunVsPrevWeek: prev ? stats.longestRun - prev.longestRun : null,
      longestRunVs4WeekAvg:
        avgLongestRun !== null ? stats.longestRun - avgLongestRun : null,
      longestRunCheck: longestRunCheck(stats),
    };
  });
}

export function groupActivitiesByWeek(
  activities: Activity[]
): Map<string, Activity[]> {
  const groups = new Map<string, Activity[]>();
  for (const activity of activities) {
    const weekStart = mondayOf(activity.date);
    const existing = groups.get(weekStart);
    if (existing) {
      existing.push(activity);
    } else {
      groups.set(weekStart, [activity]);
    }
  }
  return groups;
}

export function groupActivitiesByDate(
  activities: Activity[]
): Map<string, Activity[]> {
  const groups = new Map<string, Activity[]>();
  for (const activity of activities) {
    const existing = groups.get(activity.date);
    if (existing) {
      existing.push(activity);
    } else {
      groups.set(activity.date, [activity]);
    }
  }
  return groups;
}
