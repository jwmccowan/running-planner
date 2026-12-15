import { config } from "./config";
import { formatDistance } from "./format";
import { acuteLevel } from "./levels";
import { isRun, type Activity, type LongRunCheck, type Run, type WeekSummary } from "./types";
import { WEEKDAY_NAMES, weekdayIndex } from "./dates";

// Big steps: weeks that build faster than the rules of thumb, and long runs that jump. DESIGN.md's voice applies:
// the words describe the change, scale calmly ("a big step", "a much bigger step"), give the number that fits,
// and leave the decision with the runner.

export type StepLevel = "warning" | "alert";

export type BigStep =
  | {
      kind: "week";
      week: number; // 1-based
      summary: WeekSummary;
      level: StepLevel;
      percentOfAverage: number | null; // acute as a percentage of chronic, null when chronic is 0
      plannedPercentOfAverage: number | null; // the same against chronic as planned
      lighterKm: number; // how much lighter the last weeks were than planned (0 when they went to plan)
      fit: number; // the most that keeps the week inside the range, rounded down to 0.5 km
    }
  | {
      kind: "long";
      week: number;
      summary: WeekSummary;
      level: StepLevel;
      check: LongRunCheck;
      fit: number; // the longest run that wouldn't be flagged, rounded down to 0.5 km
    };

// Rounded down to the nearest 0.5 km, so "keeps it within" is always true
export function roundDownHalf(km: number): number {
  return Math.floor(km * 2 + 1e-9) / 2;
}

export function stepWords(level: StepLevel): string {
  return level === "alert" ? "a much bigger step" : "a big step";
}

// "133%"
export function formatPercentOf(ratio: number): string {
  return `${Math.round(ratio)}%`;
}

function percentOf(acute: number, chronic: number | null): number | null {
  return chronic === null || chronic <= 0 ? null : (acute / chronic) * 100;
}

// A week's distance as a percentage of its average: as run, and as it would be had earlier weeks gone to plan
export function percentOfAverage(summary: WeekSummary): number | null {
  return percentOf(summary.acuteDistance, summary.chronicDistance);
}

export function plannedPercentOfAverage(summary: WeekSummary): number | null {
  return percentOf(summary.acuteDistance, summary.plannedChronicDistance);
}

// How many points lighter weeks before have to add before the week says what it was as planned, so a small
// difference doesn't add a figure nobody plans by
const AS_PLANNED_MIN_POINTS = 5;

// The week's percentage of its average as planned, when lighter weeks before made it bigger by enough to say so
// ("120% as planned"), or null
export function asPlannedPercent(summary: WeekSummary): number | null {
  const asRun = percentOfAverage(summary);
  const planned = plannedPercentOfAverage(summary);
  if (asRun === null || planned === null) return null;
  return asRun - planned >= AS_PLANNED_MIN_POINTS ? planned : null;
}

// The longest run that stays inside the rules: up to 10% longer, or 1 km, whichever is more
export function longRunFit(previousLongest: number): number {
  return roundDownHalf(
    Math.max(previousLongest * (1 + config.longRunWarningPercent / 100), previousLongest + config.longRunMinFlaggedKm)
  );
}

// What the longest-run fit stays within, in words: "within 10%", or "within 1 km" for short runs
export function longRunFitWords(check: LongRunCheck): string {
  const tenPercent = check.previousLongest * (config.longRunWarningPercent / 100);
  return tenPercent >= config.longRunMinFlaggedKm
    ? `within ${config.longRunWarningPercent}%`
    : `within ${formatDistance(config.longRunMinFlaggedKm)}`;
}

// How much lighter the weeks in the 4-week average were than planned, in km
function lighterThanPlanned(summary: WeekSummary): number {
  if (summary.chronicDistance === null || summary.plannedChronicDistance === null) return 0;
  return Math.max(0, (summary.plannedChronicDistance - summary.chronicDistance) * summary.chronicWeeks);
}

export function bigSteps(summaries: WeekSummary[]): BigStep[] {
  const steps: BigStep[] = [];
  summaries.forEach((summary, i) => {
    const level = acuteLevel(summary);
    if (level === "warning" || level === "alert") {
      steps.push({
        kind: "week",
        week: i + 1,
        summary,
        level,
        percentOfAverage: percentOf(summary.acuteDistance, summary.chronicDistance),
        plannedPercentOfAverage: percentOf(summary.acuteDistance, summary.plannedChronicDistance),
        lighterKm: lighterThanPlanned(summary),
        fit: roundDownHalf(summary.idealAcuteRange?.[1] ?? 0),
      });
    }
    const check = summary.longestRunCheck;
    if (check && check.level !== "ok") {
      steps.push({ kind: "long", week: i + 1, summary, level: check.level, check, fit: longRunFit(check.previousLongest) });
    }
  });
  return steps;
}

// Whether a week is a bigger step than it would have been with the plan as written
export function biggerThanPlanned(summary: WeekSummary): boolean {
  const asRun = levelRank(acuteLevel(summary));
  const planned = levelRank(plannedAcuteLevel(summary));
  return asRun > planned && lighterThanPlanned(summary) > 0.5;
}

function levelRank(level: ReturnType<typeof acuteLevel>): number {
  return level === "alert" ? 2 : level === "warning" ? 1 : 0;
}

// The week's level against chronic distance as planned
export function plannedAcuteLevel(summary: WeekSummary): ReturnType<typeof acuteLevel> {
  return acuteLevel({ ...summary, chronicDistance: summary.plannedChronicDistance });
}

// One big step as a sentence, for lists and Claude: what, how big, why, and what fits
export function bigStepText(step: BigStep): { title: string; detail: string; fit: string } {
  const s = step.summary;
  if (step.kind === "long") {
    const over = s.longestRun - step.check.previousLongest;
    return {
      title: `Week ${step.week} · long run ${formatDistance(s.longestRun)}, ${stepWords(step.level)}`,
      detail: `${formatDistance(over)} (${Math.round(step.check.increasePercent)}%) longer than your longest in the last ${config.longRunLookbackWeeks} weeks (${formatDistance(step.check.previousLongest)}).`,
      fit: `${formatDistance(step.fit)} keeps it ${longRunFitWords(step.check)}.`,
    };
  }
  const high = s.idealAcuteRange?.[1] ?? 0;
  const ofAverage =
    step.percentOfAverage === null
      ? "with nothing run in the weeks before"
      : `${formatPercentOf(step.percentOfAverage)} of your ${s.chronicWeeks}-week average`;
  let why = "";
  if (step.lighterKm > 0.5 && step.plannedPercentOfAverage !== null && biggerThanPlanned(s)) {
    why = ` Recent weeks were ${formatDistance(Math.round(step.lighterKm))} lighter than planned; as planned it was ${formatPercentOf(step.plannedPercentOfAverage)}.`;
  }
  return {
    title: `Week ${step.week} · ${formatDistance(s.acuteDistance)}, ${stepWords(step.level)}`,
    detail: `${ofAverage}, ${formatDistance(s.acuteDistance - high)} above your range (up to ${formatDistance(high)}).${why}`,
    fit: high > 0 ? `${formatDistance(step.fit)} keeps it within your range.` : "",
  };
}

// The effect of missed or shorter runs, said once in the week where they happened: which later weeks it makes a
// bigger step than planned. Only when it changes something
export type MissedRunEffect = {
  week: number; // the week where runs were missed or shorter (1-based)
  missed: Run[]; // the runs marked missed that week
  shortKm: number; // how much less was run than planned that week
  affected: { week: number; summary: WeekSummary }[]; // later weeks that became bigger steps than planned
};

export function missedRunEffects(summaries: WeekSummary[], activities: Activity[]): MissedRunEffect[] {
  const short = (s: WeekSummary) => s.loggedRuns > 0 && s.plannedDistance - s.acuteDistance > 0.5;
  const effects: MissedRunEffect[] = [];
  summaries.forEach((summary, i) => {
    if (!short(summary)) return;
    const affected: MissedRunEffect["affected"] = [];
    // Weeks whose 4-week average includes this one, up to the next week that was short itself (which says its own)
    for (let j = i + 1; j < summaries.length && j <= i + config.chronicWeeks; j++) {
      if (biggerThanPlanned(summaries[j])) affected.push({ week: j + 1, summary: summaries[j] });
      if (short(summaries[j])) break;
    }
    if (affected.length === 0) return;
    effects.push({
      week: i + 1,
      missed: activities.filter(isRun).filter(
        (a) => a.status === "missed" && a.distance > 0 && a.date >= summary.startDate && a.date <= summary.endDate
      ),
      shortKm: summary.plannedDistance - summary.acuteDistance,
      affected,
    });
  });
  return effects;
}

// "Friday's 10 km and Sunday's 12 km"
function missedRunsWords(missed: Run[]): string {
  const names = missed
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((a) => `${WEEKDAY_NAMES[weekdayIndex(a.date)]}'s ${formatDistance(a.distance)}`);
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// "Sunday's 12 km missed. Week 3 is now 133% of its 4-week average (120% as planned): a big step. 37 km keeps it
// within your range. Weeks 4 and 5 become big steps too, week 5 a much bigger one."
export function missedRunEffectText(effect: MissedRunEffect): string {
  const what =
    effect.missed.length > 0
      ? `${missedRunsWords(effect.missed)} missed.`
      : `${formatDistance(effect.shortKm)} less run than planned.`;
  const [first, ...rest] = effect.affected;
  const s = first.summary;
  const level = acuteLevel(s);
  const ratio = percentOf(s.acuteDistance, s.chronicDistance);
  const planned = percentOf(s.acuteDistance, s.plannedChronicDistance);
  let text = `${what} Week ${first.week} is now ${ratio === null ? "a step up" : `${formatPercentOf(ratio)} of its ${s.chronicWeeks}-week average`}`;
  if (planned !== null) text += ` (${formatPercentOf(planned)} as planned)`;
  if (level === "warning" || level === "alert") {
    text += `: ${stepWords(level)}.`;
    const high = s.idealAcuteRange?.[1] ?? 0;
    if (high > 0) text += ` ${formatDistance(roundDownHalf(high))} keeps it within your range.`;
  } else {
    text += ".";
  }
  if (rest.length > 0) {
    const weeks = rest.map((r) => r.week);
    if (weeks.length === 1) {
      const only = acuteLevel(rest[0].summary);
      text += ` Week ${weeks[0]} becomes ${stepWords(only === "alert" ? "alert" : "warning")} too.`;
    } else {
      const much = rest.filter((r) => acuteLevel(r.summary) === "alert").map((r) => r.week);
      text += ` Weeks ${weeks.slice(0, -1).join(", ")} and ${weeks[weeks.length - 1]} become big steps too`;
      text += much.length === 0 ? "." : much.length === weeks.length ? ", much bigger ones." : `, week ${much[0]} a much bigger one.`;
    }
  }
  return text;
}

