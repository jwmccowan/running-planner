import { config } from "./config";
import { addDays } from "./dates";
import type { Run, WeekSummary } from "./types";

type Slot = { day: number; kind: "long" | "workout" | "easy"; share: number }; // day: 0 = Monday

// Each run's share of the week, from hand-made plans. Monday is always a rest day, and the
// workout is about the size of an easy run.
const SHAPES = {
  1: [{ day: 6, kind: "long", share: 1 }],
  2: [
    { day: 2, kind: "easy", share: 0.45 },
    { day: 6, kind: "long", share: 0.55 },
  ],
  3: [
    { day: 2, kind: "workout", share: 0.25 },
    { day: 4, kind: "easy", share: 0.33 },
    { day: 6, kind: "long", share: 0.42 },
  ],
  4: [
    { day: 1, kind: "easy", share: 0.24 },
    { day: 3, kind: "easy", share: 0.19 },
    { day: 4, kind: "workout", share: 0.22 },
    { day: 6, kind: "long", share: 0.35 },
  ],
  5: [
    { day: 1, kind: "easy", share: 0.185 },
    { day: 2, kind: "workout", share: 0.185 },
    { day: 4, kind: "easy", share: 0.185 },
    { day: 5, kind: "easy", share: 0.145 },
    { day: 6, kind: "long", share: 0.3 },
  ],
  6: [
    { day: 1, kind: "easy", share: 0.165 },
    { day: 2, kind: "workout", share: 0.165 },
    { day: 3, kind: "easy", share: 0.12 },
    { day: 4, kind: "easy", share: 0.165 },
    { day: 5, kind: "easy", share: 0.115 },
    { day: 6, kind: "long", share: 0.27 },
  ],
} satisfies Record<number, Slot[]>;

export type RunCount = keyof typeof SHAPES;
export const RUN_COUNTS = Object.keys(SHAPES).map(Number) as RunCount[];

const NAMES: Record<Slot["kind"], string> = {
  long: "Long run",
  workout: "Workout",
  easy: "Easy run",
};

// A workout's warm-up and cool-down are each this long, by workout distance; the rest is intense
function warmupFor(workout: number): number {
  if (workout < 6) return 1;
  if (workout < 11) return 1.5;
  return 2;
}

function roundHalf(km: number): number {
  return Math.round(km * 2) / 2;
}

// Splits km by shares in 0.5 km steps that add up exactly: each gets its share rounded down,
// and the leftover steps go to the runs that lost the most to rounding
function splitByShares(km: number, shares: number[]): number[] {
  const halves = Math.round(km * 2);
  const exact = shares.map((s) => s * halves);
  const parts = exact.map(Math.floor);
  const leftover = halves - parts.reduce((sum, p) => sum + p, 0);
  const byRemainder = exact.map((e, i) => i).sort((a, b) => exact[b] - parts[b] - (exact[a] - parts[a]));
  byRemainder.slice(0, leftover).forEach((i) => parts[i]++);
  return parts.map((p) => p / 2);
}

// Runs this long or longer are whole km, so an out-and-back turns at a whole km
const WHOLE_KM_FROM = 8;

// Rounds runs of WHOLE_KM_FROM or more down to whole km and gives each spare 0.5 km, so the total stays
// the same, to the first of: a run just under WHOLE_KM_FROM, the shortest run it makes whole, the
// shortest run under WHOLE_KM_FROM, the shortest run
function wholeLongRuns(distances: number[]): number[] {
  const rounded = distances.map((d) => (d >= WHOLE_KM_FROM ? Math.floor(d) : d));
  let spareHalves = Math.round((distances.reduce((sum, d) => sum + d, 0) - rounded.reduce((sum, d) => sum + d, 0)) * 2);
  while (spareHalves > 0) {
    const all = rounded.map((d, i) => i);
    const almostWhole = all.filter((i) => rounded[i] === WHOLE_KM_FROM - 0.5);
    const halves = all.filter((i) => !Number.isInteger(rounded[i]));
    const short = all.filter((i) => rounded[i] < WHOLE_KM_FROM);
    const candidates = [almostWhole, halves, short, all].find((c) => c.length > 0)!;
    const shortest = candidates.reduce((best, i) => (rounded[i] < rounded[best] ? i : best));
    rounded[shortest] += 0.5;
    spareHalves--;
  }
  return rounded;
}

// The bigger of the last two weeks plus a step, so a single down week doesn't pull the next week down,
// but never above the top of the ideal acute range
export function suggestedWeekTarget(lastTwoWeeks: number[], chronicDistance: number | null): number | null {
  if (lastTwoWeeks.length === 0 || chronicDistance === null) return null;
  const step = Math.max(...lastTwoWeeks) * (1 + config.generatedIncreasePercent / 100);
  return roundHalf(Math.min(step, chronicDistance * config.acuteRangeHigh));
}

// The suggested target for one of the plan's weeks, from the two weeks before it (prior weeks included)
export function suggestedTargetForWeek(
  priorWeeklyDistances: number[],
  summaries: WeekSummary[],
  weekStart: string
): number | null {
  const index = summaries.findIndex((s) => s.startDate === weekStart);
  if (index === -1) return null;
  const earlier = [...priorWeeklyDistances, ...summaries.slice(0, index).map((s) => s.acuteDistance)];
  return suggestedWeekTarget(earlier.slice(-2), summaries[index].chronicDistance);
}

// One week of runs adding up to targetKm (rounded to 0.5 km), split by each run's share
export function generateWeek(
  weekStart: string,
  targetKm: number,
  runCount: RunCount,
  newId: () => string = () => crypto.randomUUID()
): Run[] {
  const slots: Slot[] = SHAPES[runCount];
  const distances = wholeLongRuns(splitByShares(targetKm, slots.map((s) => s.share)));
  return slots.map((slot, i) => ({
    id: newId(),
    name: NAMES[slot.kind],
    date: addDays(weekStart, slot.day),
    distance: distances[i],
    intenseDistance: slot.kind === "workout" ? Math.max(0, distances[i] - 2 * warmupFor(distances[i])) : 0,
    type: "run",
    runType: slot.kind,
  }));
}
