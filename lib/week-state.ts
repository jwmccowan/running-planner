import type { WeekSummary } from "./types";

// Where a week is against today: run, under way, or still to come. Charts draw what's been run solid and
// what's to come pale, with this week in volt
export type WeekState = "past" | "now" | "future";

export function weekState(summary: WeekSummary, index: number, today: string | null, currentWeek: number | null): WeekState {
  if (currentWeek === index) return "now";
  if (today !== null && summary.endDate < today) return "past";
  return "future";
}
