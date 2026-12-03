import type { WeekSummary } from "./types";

// The plan's load chart: one column per week, on a shared distance scale

export type ChartWeek = {
  number: number; // 1-based week of the plan
  summary: WeekSummary;
  blockStart: boolean; // a block bar sits before this week
};

export type LoadChart = {
  weeks: ChartWeek[];
  max: number; // km at the top of the chart
  ticks: number[]; // km values for gridlines, from 0 up to max
};

const MIN_MAX_KM = 10;
const MAX_TICKS = 5;

// A round top for the y axis and evenly spaced gridlines below it (steps of 1, 2 or 5 × 10ⁿ km)
export function niceScale(value: number): { max: number; ticks: number[] } {
  const target = Math.max(value, MIN_MAX_KM);
  const magnitude = 10 ** Math.floor(Math.log10(target / MAX_TICKS));
  const step =
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => Math.ceil(target / s) <= MAX_TICKS) ?? 10 * magnitude;
  const max = Math.ceil(target / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  return { max, ticks };
}

export function loadChart(summaries: WeekSummary[], blockStarts: string[]): LoadChart {
  const highest = Math.max(
    0,
    ...summaries.flatMap((s) => [s.acuteDistance, s.plannedDistance, s.longestRun, s.idealAcuteRange?.[1] ?? 0])
  );
  return {
    weeks: summaries.map((summary, i) => ({
      number: i + 1,
      summary,
      blockStart: i > 0 && blockStarts.includes(summary.startDate),
    })),
    ...niceScale(highest),
  };
}

// A distance as a percentage of the chart's height, for positioning from the bottom
export function heightPercent(km: number, max: number): number {
  return max > 0 ? (Math.min(Math.max(km, 0), max) / max) * 100 : 0;
}

// How often to label weeks along the bottom, so labels don't crowd on long plans
export function weekLabelStep(weekCount: number): number {
  return Math.max(1, Math.ceil(weekCount / 20));
}
