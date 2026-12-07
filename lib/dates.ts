// Dates are ISO strings (YYYY-MM-DD) with no time zone. The Date objects
// here are only for arithmetic and are always read and written in UTC.

const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const WEEKDAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export function parseDate(iso: string): Date {
  return new Date(iso + "T00:00:00Z");
}

// A real calendar date written YYYY-MM-DD. "2026-11-31" has the shape, but Date would roll it over to Dec 1
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseDate(value);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDays(iso: string, days: number): string {
  const d = parseDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weeksBetween(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / (7 * DAY_MS));
}

// 0 for Monday through 6 for Sunday
export function weekdayIndex(iso: string): number {
  return (parseDate(iso).getUTCDay() + 6) % 7;
}

export function isMonday(iso: string): boolean {
  return weekdayIndex(iso) === 0;
}

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

// The first Monday after the given date (a week later if it's already a Monday)
export function nextMonday(iso: string): string {
  return addDays(mondayOf(iso), 7);
}

export function weekDates(weekStart: string): string[] {
  return WEEKDAYS.map((_, i) => addDays(weekStart, i));
}

// Today's date where the code runs: the user's local date in the browser, UTC on the server
export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}
