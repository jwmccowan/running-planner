import { parseDate } from "./dates";

// How numbers, distances and dates are shown. Distances are stored in km.
const LOCALE = "en-US";

export const DISTANCE_UNIT = "km";

export function formatNumber(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function formatDistance(km: number): string {
  return `${formatNumber(km)} ${DISTANCE_UNIT}`;
}

function formatIso(iso: string, options: Intl.DateTimeFormatOptions): string {
  return parseDate(iso).toLocaleDateString(LOCALE, { ...options, timeZone: "UTC" });
}

// "+12%", "-5%"
export function formatSignedPercent(n: number): string {
  return `${n >= 0 ? "+" : ""}${Math.round(n)}%`;
}

// A week's acute distance against last week and against chronic distance, saying what each compares with:
// "+3% on last week", "+25% on 4-week average" (the chronic average covers fewer weeks early in a plan)
export function changeOnLastWeek(change: number): string {
  return `${formatSignedPercent(change)} on last week`;
}

export function changeOnAverage(change: number, weeks: number): string {
  return `${formatSignedPercent(change)} on ${weeks}-week average`;
}

// "Tuesday, December 8, 2026"
export function formatLongDate(iso: string): string {
  return formatIso(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

// "Dec 8, 2026", or "Tue, Dec 8, 2026" with the weekday
export function formatShortDate(iso: string, { withWeekday = false } = {}): string {
  return formatIso(iso, {
    weekday: withWeekday ? "short" : undefined,
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// "Tue, Dec 8": a day near today, where the year goes without saying
export function formatDay(iso: string): string {
  return formatIso(iso, { weekday: "short", month: "short", day: "numeric" });
}

// "Dec 7 – Dec 13"
export function formatWeekRange(start: string, end: string): string {
  const fmt = (iso: string) => formatIso(iso, { month: "short", day: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

// "Mar 1 – Jun 20, 2027", or "Dec 7, 2026 – Mar 28, 2027" across years
export function formatPlanRange(start: string, end: string): string {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const startText = formatIso(start, { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
  return `${startText} – ${formatShortDate(end)}`;
}

// "Dec 2, 2026, 2:14 PM" in the given time zone
export function formatDateTime(date: Date, timeZone: string): string {
  return date.toLocaleString(LOCALE, { dateStyle: "medium", timeStyle: "short", timeZone });
}

const TIME_AGO_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 24 * 60 * 60 * 1000],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
];

// "5 minutes ago", "yesterday", or "just now" under a minute
export function formatTimeAgo(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime();
  for (const [unit, ms] of TIME_AGO_UNITS) {
    if (elapsed >= ms) {
      return new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" }).format(-Math.floor(elapsed / ms), unit);
    }
  }
  return "just now";
}

// "week 3", "weeks 3 and 4", "weeks 3, 4 and 5"
export function listWeeks(weeks: number[]): string {
  if (weeks.length === 0) return "";
  if (weeks.length === 1) return `week ${weeks[0]}`;
  return `weeks ${weeks.slice(0, -1).join(", ")} and ${weeks[weeks.length - 1]}`;
}

// "3 weeks", "1 week"
export function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}
