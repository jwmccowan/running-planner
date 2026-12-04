import { computeWeekSummaries, groupActivitiesByDate, longRunChecks } from "../calculations";
import { config } from "../config";
import { addDays, WEEKDAYS } from "../dates";
import { changeOnAverage, changeOnLastWeek, formatDistance, formatNumber, formatSignedPercent } from "../format";
import { ACUTE_LEVEL_TEXT, acuteLevel, easyLevel } from "../levels";
import { planEndDate } from "../plan-settings";
import type { Activity, LongRunCheck, Plan, WeekSummary } from "../types";

// A plan as compact text for Claude to read: the same stats the week summaries show, then each day's activities


// One template literal on purpose: the production minifier folds config constants into
// template literals joined with +, and dropped parts of this text when it was written that way
function thresholdsText(): string {
  return `Thresholds (app defaults, not advice): acute distance should be within ${config.acuteRangeLow}–${config.acuteRangeHigh}× chronic distance (the average of the previous ${config.chronicWeeks} weeks), and is a warning above ${config.acuteRangeWarning}× and an alert above ${config.acuteRangeAlert}× (below the range is usually a down week, not a risk); at least ${config.easyTargetPercent}% of distance easy, and a warning below ${config.easyWarningPercent}%; a run is a warning when it's more than ${config.longRunWarningPercent}% longer than the longest run in the previous ${config.longRunLookbackWeeks} weeks, an alert above ${config.longRunAlertPercent}%, and never flagged for ${config.longRunMinFlaggedKm} km or less. Done runs count the distance actually run; missed runs and gym sessions don't count toward any of these.`;
}

function longRunText(check: LongRunCheck): string {
  return `${formatSignedPercent(check.increasePercent)} on the longest in the previous ${config.longRunLookbackWeeks} weeks (${formatDistance(check.previousLongest)}): ${check.level}`;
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
  return (
    `${distance} Chronic ${formatDistance(week.chronicDistance)} (${week.chronicWeeks} wks), ` +
    `ideal range ${formatNumber(low)}–${formatDistance(high)}${onAverage}: ` +
    `${ACUTE_LEVEL_TEXT[level]}${level === "warning" || level === "alert" ? ` (${level})` : ""}.`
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
  const { actual } = activity;
  const asPlanned = actual && actual.distance === activity.distance && actual.intenseDistance === activity.intenseDistance;
  if (activity.status === "completed") parts.push(actual && !asPlanned ? `done, ran ${distanceText(actual)}` : "done");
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
      `- Easy: ${Math.round(week.percentEasy)}%${easyLevel(week) === "warning" ? " (warning)" : ""}` +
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
