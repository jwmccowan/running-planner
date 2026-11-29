import { parseDate } from "./dates";

// How numbers, distances and dates are shown. Distances are stored in km.
const LOCALE = "en-US";

export const DISTANCE_UNIT = "km";

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function formatDistance(km: number): string {
  return `${formatNumber(km)} ${DISTANCE_UNIT}`;
}

function formatIso(iso: string, options: Intl.DateTimeFormatOptions): string {
  return parseDate(iso).toLocaleDateString(LOCALE, { ...options, timeZone: "UTC" });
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
