import { computeWeekSummaries, groupActivitiesByDate, longRunChecks } from "../calculations";
import { config } from "../config";
import { addDays, WEEKDAYS } from "../dates";
import { changeOnAverage, changeOnLastWeek, formatDistance, formatNumber, formatSignedPercent } from "../format";
import { acuteLevel, acuteLevelWords, easyLevel } from "../levels";
import { biggerThanPlanned, formatPercentOf, longRunFit, longRunFitWords, roundDownHalf, stepWords } from "../big-steps";
import { planEndDate } from "../plan-settings";
import type { Activity, LongRunCheck, Plan, WeekSummary } from "../types";

// A plan as compact text for Claude to read: the same stats the week summaries show, then each day's activities


// One template literal on purpose: the production minifier folds config constants into
// template literals joined with +, and dropped parts of this text when it was written that way
function thresholdsText(): string {
  return `Thresholds (app defaults and rules of thumb, not advice): acute distance should be within ${config.acuteRangeLow}–${config.acuteRangeHigh}× chronic distance (the average of the previous ${config.chronicWeeks} weeks); above ${config.acuteRangeWarning}× a week is a big step, and above ${config.acuteRangeAlert}× a much bigger step (below the range is usually a down week or a taper); at least ${config.easyTargetPercent}% of distance easy, flagged below ${config.easyWarningPercent}%; a run more than ${config.longRunWarningPercent}% longer than the longest run in the previous ${config.longRunLookbackWeeks} weeks is a big step, more than ${config.longRunAlertPercent}% a much bigger step, and ${config.longRunMinFlaggedKm} km or less is never flagged; races aren't flagged. Done runs count the distance actually run; missed runs and gym sessions don't count toward any of these. "As planned" compares with the 4-week average if every earlier run had gone to plan, to show the effect of missed or shorter runs. Describe big steps as the change they are, with the distance that fits, not as a danger.`;
}

function longRunText(check: LongRunCheck): string {
  const base = `${formatSignedPercent(check.increasePercent)} on the longest in the previous ${config.longRunLookbackWeeks} weeks (${formatDistance(check.previousLongest)})`;
  if (check.level === "ok") return base;
  return `${base}: ${stepWords(check.level)}; ${formatDistance(longRunFit(check.previousLongest))} keeps it ${longRunFitWords(check)}`;
}

function loadLine(week: WeekSummary): string {
  const change = week.weekOverWeekChange === null ? "" : `, ${changeOnLastWeek(week.weekOverWeekChange)}`;
  const distance = `Distance: ${formatDistance(week.acuteDistance)}${change}.`;
  if (week.chronicDistance === null || week.idealAcuteRange === null) {
    return `${distance} No earlier weeks, so no chronic distance or ideal range.`;
  }
  const [low, high] = week.idealAcuteRange;
  const level = acuteLevel(week) ?? "ok";
  const onAverage =
    week.acuteVsChronicChange === null ? "" : ` (${changeOnAverage(week.acuteVsChronicChange, week.chronicWeeks)})`;
  const big = level === "warning" || level === "alert";
  const planned =
    week.plannedChronicDistance !== null && biggerThanPlanned(week)
      ? ` Recent weeks were ${formatDistance(Math.round((week.plannedChronicDistance - week.chronicDistance) * week.chronicWeeks))} lighter than planned; as planned it was ${formatPercentOf((week.acuteDistance / week.plannedChronicDistance) * 100)} of its average.`
      : "";
  return (
    `${distance} Chronic ${formatDistance(week.chronicDistance)} (${week.chronicWeeks} wks), ` +
    `ideal range ${formatNumber(low)}–${formatDistance(high)}${onAverage}: ` +
    `${acuteLevelWords(week)}${big ? `, ${stepWords(level)}; ${formatDistance(roundDownHalf(high))} keeps it within the range` : ""}.${planned}`
  );
}

// "10 km (4 km intense)"
function distanceText({ distance, intenseDistance }: { distance: number; intenseDistance: number }): string {
  return `${formatDistance(distance)}${intenseDistance > 0 ? ` (${formatDistance(intenseDistance)} intense)` : ""}`;
}

function activityText(activity: Activity, check: LongRunCheck | undefined): string {
  const parts = [`${activity.name} (id: ${activity.id})`];
  if (activity.type === "run") {
    parts.push(distanceText(activity), activity.runType);
  } else {
    parts.push("gym");
  }
  const ranDifferently =
    activity.type === "run" &&
    activity.actual &&
    (activity.actual.distance !== activity.distance || activity.actual.intenseDistance !== activity.intenseDistance)
      ? activity.actual
      : null;
  if (activity.status === "completed") parts.push(ranDifferently ? `done, ran ${distanceText(ranDifferently)}` : "done");
  if (activity.status === "missed") parts.push("missed");
  if (check && check.level !== "ok") parts.push(`▲ ${longRunText(check)}`);
  // Quoted, so line breaks and commas in the user's text can't run into the next field
  if (activity.notes) parts.push(`notes: ${JSON.stringify(activity.notes)}`);
  return parts.join(", ");
}

function weekText(plan: Plan, week: WeekSummary, index: number, checks: Map<string, LongRunCheck>): string {
  const blockStart = plan.blockStarts.includes(week.startDate) ? ", a new block starts" : "";
  const lines = [`Week ${index + 1} (${week.startDate} to ${week.endDate})${blockStart}:`, `- ${loadLine(week)}`];
  if (week.loggedRuns > 0) {
    lines.push(`- Ran: ${formatNumber(week.ranDistance)} of ${formatDistance(week.plannedDistance)} planned.`);
  }
  if (week.acuteDistance > 0) {
    lines.push(
      `- Easy: ${Math.round(week.percentEasy)}%${easyLevel(week) === "warning" ? ` (below ${config.easyWarningPercent}%)` : ""}` +
        (week.intenseDistance > 0 ? ` (${formatDistance(week.intenseDistance)} intense)` : "") +
        `. Longest run: ${formatDistance(week.longestRun)}` +
        (week.longestRunCheck ? `, ${longRunText(week.longestRunCheck)}.` : ".")
    );
  }

  const byDate = groupActivitiesByDate(plan.activities);
  const days = WEEKDAYS.flatMap((weekday, i) => {
    const date = addDays(week.startDate, i);
    return (byDate.get(date) ?? []).map((a) => `  - ${weekday} ${date}: ${activityText(a, checks.get(a.id))}`);
  });
  lines.push(days.length > 0 ? "- Activities:" : "- No activities.", ...days);
  return lines.join("\n");
}

function planWeeks(plan: Plan): { weeks: WeekSummary[]; checks: Map<string, LongRunCheck> } {
  return {
    weeks: computeWeekSummaries(
      plan.activities,
      plan.startDate,
      plan.weekCount,
      plan.priorWeeklyDistances,
      plan.priorLongestRun
    ),
    checks: longRunChecks(plan.activities, plan.startDate, plan.priorLongestRun),
  };
}

// from/to (ISO dates) limit which weeks are shown; stats always use the whole plan and its history
export function formatPlan(plan: Plan, { from, to }: { from?: string; to?: string } = {}): string {
  const { weeks, checks } = planWeeks(plan);

  const prior = plan.priorWeeklyDistances.length
    ? `Prior weekly distances before the plan (oldest first): ${plan.priorWeeklyDistances.map(formatNumber).join(", ")} km.`
    : "No prior weekly distances.";
  const priorLongest =
    plan.priorLongestRun === null
      ? "No longest run before the plan."
      : `Longest run in the ${config.longRunLookbackWeeks} weeks before the plan: ${formatDistance(plan.priorLongestRun)}.`;

  const shown = weeks
    .map((week, i) => ({ week, i }))
    .filter(({ week }) => (!from || week.endDate >= from) && (!to || week.startDate <= to));

  return [
    `${plan.name} (id: ${plan.id}): ${plan.startDate} to ${planEndDate(plan.startDate, plan.weekCount)}, ${plan.weekCount} weeks, Monday to Sunday.`,
    `${prior} ${priorLongest}`,
    thresholdsText(),
    ...(shown.length > 0 ? shown.map(({ week, i }) => weekText(plan, week, i, checks)) : ["No weeks in that date range."]),
  ].join("\n\n");
}

// Just the weeks containing these dates, e.g. the weeks an edit changed
export function formatWeeksContaining(plan: Plan, dates: string[]): string {
  const { weeks, checks } = planWeeks(plan);
  return weeks
    .map((week, i) => ({ week, i }))
    .filter(({ week }) => dates.some((d) => d >= week.startDate && d <= week.endDate))
    .map(({ week, i }) => weekText(plan, week, i, checks))
    .join("\n\n");
}
