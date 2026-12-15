import type { BigStep } from "./big-steps";
import { biggerThanPlanned, formatPercentOf, percentOfAverage, plannedPercentOfAverage } from "./big-steps";
import type { BlockInfo } from "./blocks";
import { config } from "./config";
import { formatDistance, formatNumber, listWeeks, plural } from "./format";
import { acuteLevel, acuteLevelWords, easyLevel, isBigStep } from "./levels";
import { isRun, type Activity, type Run, type RunType, type WeekSummary } from "./types";
import type { WeekState } from "./week-state";

// The answers above the Insights charts: a label, a big figure, and the rest in a line ("This week 12 km builds to
// 19 km by week 13"). Each chart tells one story, and this is its answer (DESIGN.md)

export type ChartAnswer = { label: string; figure: string; rest?: string };

// The week with the most distance, the first of them on a tie
export function peakWeek(summaries: WeekSummary[]): number {
  return summaries.reduce((best, s, i) => (s.acuteDistance > summaries[best].acuteDistance ? i : best), 0);
}

// The load chart: this week's distance, its level, what's been run, the peak and the big steps while the plan is
// under way; else the peak week
export function loadAnswer(summaries: WeekSummary[], currentWeek: number | null): ChartAnswer {
  if (summaries.length === 0) return { label: "No weeks", figure: "—" };
  const peakIndex = peakWeek(summaries);
  const peak = summaries[peakIndex];
  const big = summaries.flatMap((s, i) => (isBigStep(s) ? [i + 1] : []));
  const steps = big.length > 0 ? `big steps in ${listWeeks(big)}` : "no week above your range";
  if (currentWeek !== null) {
    const now = summaries[currentWeek];
    const rest = [
      acuteLevelWords(now),
      `${formatDistance(now.ranDistance)} run so far`,
      `peaks at ${formatDistance(peak.acuteDistance)} in week ${peakIndex + 1}`,
      steps,
    ];
    return { label: "This week", figure: formatDistance(now.acuteDistance), rest: rest.filter(Boolean).join(" · ") };
  }
  return { label: "Peak week", figure: formatDistance(peak.acuteDistance), rest: `week ${peakIndex + 1} · ${steps}` };
}

// What you've run: so far against the plan, and how many later weeks lighter weeks made bigger steps
export function ranAnswer(summaries: WeekSummary[], currentWeek: number | null): ChartAnswer {
  const logged = summaries.filter((s) => s.loggedRuns > 0);
  if (logged.length === 0) {
    const total = summaries.reduce((sum, s) => sum + s.acuteDistance, 0);
    return {
      label: "Planned",
      figure: formatDistance(Math.round(total)),
      rest: `over ${plural(summaries.length, "week")} · nothing marked done yet`,
    };
  }
  const ran = logged.reduce((sum, s) => sum + s.ranDistance, 0);
  const planned = logged.reduce((sum, s) => sum + s.plannedDistance, 0);
  // Points above what the week would have been had earlier weeks gone to plan
  const overPlan = (s: WeekSummary) => (percentOfAverage(s) ?? 0) - (plannedPercentOfAverage(s) ?? 0);
  const bigger = summaries
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => biggerThanPlanned(s))
    .sort((a, b) => overPlan(b.s) - overPlan(a.s));
  const soFar = currentWeek !== null ? " so far" : "";
  const lighter =
    bigger.length > 0
      ? ` · lighter weeks made ${plural(bigger.length, "later week")} bigger steps, most in week ${bigger[0].i + 1}`
      : "";
  return { label: "Ran", figure: formatDistance(ran), rest: `of ${formatDistance(planned)} planned${soFar}${lighter}` };
}

// A block as wide as its weeks: where it starts and ends (week indexes) and its average week
export type BlockSpan = BlockInfo & { start: number; end: number; average: number };

export function blockSpans(summaries: WeekSummary[], blocks: BlockInfo[]): BlockSpan[] {
  return blocks.map((b) => {
    const start = summaries.findIndex((s) => s.startDate === b.startDate);
    return { ...b, start, end: start + b.weekCount - 1, average: b.distance / b.weekCount };
  });
}

// Blocks: the first block's average week to the last's, and any block lighter than the one before
export function blocksAnswer(spans: BlockSpan[]): ChartAnswer {
  if (spans.length < 2) {
    return {
      label: "One block",
      figure: formatDistance(Math.round(spans[0]?.average ?? 0)),
      rest: "a week on average · add block bars in the plan to compare blocks",
    };
  }
  const first = spans[0];
  const last = spans[spans.length - 1];
  const lighter = spans.filter((b, i) => i > 0 && b.average < spans[i - 1].average);
  const growth =
    lighter.length === 0
      ? "each block bigger than the last"
      : `${lighter.length === 1 ? "block" : "blocks"} ${lighter.map((b) => b.number).join(" and ")} lighter than the one before`;
  return {
    label: "Average week",
    figure: `${formatNumber(Math.round(first.average))} → ${formatDistance(Math.round(last.average))}`,
    rest: `block 1 to block ${spans.length} · ${growth}`,
  };
}

// Big steps: how many, in which weeks
export function bigStepsAnswer(steps: BigStep[]): ChartAnswer {
  if (steps.length === 0) {
    return {
      label: "Big steps",
      figure: "None",
      rest: `every week within your range and every long run within ${config.longRunWarningPercent}% of your last ${config.longRunLookbackWeeks} weeks`,
    };
  }
  const weeks = [...new Set(steps.map((s) => s.week))];
  const much = steps.filter((s) => s.level === "alert").length;
  return {
    label: "Big steps",
    figure: String(steps.length),
    rest: `in ${listWeeks(weeks)}${much ? ` · ${much} of them much bigger` : ""}`,
  };
}

// Against the last four: this week's percentage while the plan is under way, otherwise how many weeks were
// inside the range
export function againstAnswer(summaries: WeekSummary[], states: WeekState[], currentWeek: number | null): ChartAnswer {
  const compared = summaries.map((s, i) => ({ s, i })).filter(({ s }) => s.chronicDistance);
  if (compared.length === 0) return { label: "No earlier weeks", figure: "—", rest: "add prior weeks to compare" };
  const above = compared.filter(({ s }) => isBigStep(s));
  const below = compared.filter(({ s }) => acuteLevel(s) === "below");
  const now = currentWeek !== null ? summaries[currentWeek] : null;
  const nowPercent = now ? percentOfAverage(now) : null;
  if (now && nowPercent !== null) {
    const ahead = above.filter(({ i }) => states[i] === "future").map(({ i }) => i + 1);
    return {
      label: "This week",
      figure: formatPercentOf(nowPercent),
      rest: `of your ${now.chronicWeeks}-week average, ${acuteLevelWords(now)} · ${
        ahead.length ? `big steps ahead in ${listWeeks(ahead)}` : "no big steps ahead"
      }`,
    };
  }
  const aboveIt = above.length ? `above it in ${listWeeks(above.map(({ i }) => i + 1))}` : "never above it";
  const belowIt = below.length ? ` · below it in ${plural(below.length, "week")}, usually down weeks` : "";
  return {
    label: "Inside your range",
    figure: `${compared.length - above.length - below.length} of ${compared.length} weeks`,
    rest: aboveIt + belowIt,
  };
}

// The plan's longest race not missed, which the long run chart marks with a line
export function longestRace(activities: Activity[]): Run | null {
  const races = activities.filter(isRun).filter((a) => a.runType === "race" && a.status !== "missed");
  return races.length > 0 ? races.reduce((a, b) => (b.distance > a.distance ? b : a)) : null;
}

// A week whose longest run is a race: it's marked as a race, not as a long run the plan builds to
export function isRaceWeek(summary: WeekSummary, activities: Activity[]): boolean {
  return activities.some(
    (a) => a.type === "run" && a.runType === "race" && a.status !== "missed" && a.distance >= summary.longestRun
  );
}

// The week with the longest run that isn't a race, or the first week when there are none
export function peakLongRunWeek(summaries: WeekSummary[], raceWeeks: boolean[]): number {
  let peak = -1;
  summaries.forEach((s, i) => {
    if (raceWeeks[i] || s.longestRun <= 0) return;
    if (peak < 0 || s.longestRun > summaries[peak].longestRun) peak = i;
  });
  return Math.max(peak, 0);
}

// Long run: this week's while the plan is under way, and where it builds to; or the longest, then the race
export function longRunAnswer(
  summaries: WeekSummary[],
  currentWeek: number | null,
  peak: number,
  race: Run | null
): ChartAnswer {
  const flagged = summaries.flatMap((s, i) => (s.longestRunCheck && s.longestRunCheck.level !== "ok" ? [i + 1] : []));
  const flags = flagged.length ? ` · big steps in ${listWeeks(flagged)}` : " · no big steps";
  const longest = summaries[peak]?.longestRun ?? 0;
  if (currentWeek !== null) {
    return {
      label: "This week",
      figure: formatDistance(summaries[currentWeek].longestRun),
      rest: `builds to ${formatDistance(longest)} by week ${peak + 1}${flags}`,
    };
  }
  const then = race ? ` · then the ${formatDistance(race.distance)} race` : "";
  return { label: "Longest", figure: formatDistance(longest), rest: `week ${peak + 1}${then}${flags}` };
}

// Easy and intense: percent easy across the plan, and the weeks under the target
export function easyAnswer(summaries: WeekSummary[]): ChartAnswer {
  const total = summaries.reduce((sum, s) => sum + s.acuteDistance, 0);
  const easy = summaries.reduce((sum, s) => sum + s.easyDistance, 0);
  // Rounded so a week of exactly 80% isn't under it because of floating point
  const under = summaries.filter(
    (s) => s.acuteDistance > 0 && Math.round(s.percentEasy * 1000) / 1000 < config.easyTargetPercent
  );
  const low = summaries.flatMap((s, i) => (easyLevel(s) === "warning" ? [i + 1] : []));
  const target = under.length
    ? `under the ${config.easyTargetPercent}% target in ${plural(under.length, "week")}`
    : `every week at or above the ${config.easyTargetPercent}% target`;
  return {
    label: "Easy across the plan",
    figure: total > 0 ? `${Math.round((easy / total) * 100)}%` : "—",
    rest: target + (low.length ? `, below ${config.easyWarningPercent}% in ${listWeeks(low)}` : ""),
  };
}

// Each run type's share of all the plan's distance, as a whole percentage
export function runTypeShares(summaries: WeekSummary[]): Record<RunType, number> & { hasRaces: boolean } {
  const sum = (t: RunType) => summaries.reduce((acc, s) => acc + s.distanceByType[t], 0);
  const total = sum("long") + sum("easy") + sum("workout") + sum("race");
  const share = (t: RunType) => (total > 0 ? Math.round((sum(t) / total) * 100) : 0);
  return {
    long: share("long"),
    easy: share("easy"),
    workout: share("workout"),
    race: share("race"),
    hasRaces: sum("race") > 0,
  };
}

// Run types: long runs' share of all distance
export function mixAnswer(summaries: WeekSummary[]): ChartAnswer {
  const shares = runTypeShares(summaries);
  const races = shares.hasRaces ? `, races ${shares.race}%` : "";
  return {
    label: "Long runs",
    figure: `${shares.long}%`,
    rest: `of all distance · easy runs ${shares.easy}%, workouts ${shares.workout}%${races}`,
  };
}
