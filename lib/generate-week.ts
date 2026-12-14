import { config } from "./config";
import { addDays } from "./dates";
import type { Run, RunType, WeekSummary } from "./types";

type Kind = "long" | "workout" | "medium" | "easy";
// day: 0 = Monday. share: the run's share of the week. The workout's size comes from its intense part, and
// runs with no share split what's left of the week evenly
type Slot = { day: number; kind: Kind; share?: number };

// Monday is always a rest day. Up to 3 runs the long run takes a big share, since there are few runs to spread the
// week over; from 4 it's about a third. A medium run, about half the long run or more, gives 4 and 5 runs a shape
// between the long run and the easy runs; at 6 runs the workout does that, and the rest are easy
const SHAPES = {
  1: [{ day: 6, kind: "long", share: 1 }],
  2: [
    { day: 2, kind: "easy", share: 0.45 },
    { day: 6, kind: "long", share: 0.55 },
  ],
  3: [
    { day: 2, kind: "workout" },
    { day: 4, kind: "easy" },
    { day: 6, kind: "long", share: 0.47 },
  ],
  4: [
    { day: 1, kind: "medium" },
    { day: 3, kind: "easy", share: 0.18 },
    { day: 4, kind: "workout" },
    { day: 6, kind: "long", share: 0.35 },
  ],
  5: [
    { day: 1, kind: "medium", share: 0.2 },
    { day: 2, kind: "workout" },
    { day: 4, kind: "easy" },
    { day: 5, kind: "easy" },
    { day: 6, kind: "long", share: 0.32 },
  ],
  6: [
    { day: 1, kind: "easy" },
    { day: 2, kind: "workout" },
    { day: 3, kind: "easy" },
    { day: 4, kind: "easy" },
    { day: 5, kind: "easy" },
    { day: 6, kind: "long", share: 0.32 },
  ],
} satisfies Record<number, Slot[]>;

export type RunCount = keyof typeof SHAPES;
export const RUN_COUNTS = Object.keys(SHAPES).map(Number) as RunCount[];

const NAMES: Record<Kind, string> = {
  long: "Long run",
  workout: "Workout",
  medium: "Medium run",
  easy: "Easy run",
};

const RUN_TYPES = {
  long: "long",
  workout: "workout",
  medium: "easy",
  easy: "easy",
} satisfies Record<Kind, RunType>;

// The intense part of a workout, as a share of the week
const WORKOUT_INTENSE_SHARE = 0.15;

// A workout's warm-up and cool-down are each this long, by the length of its intense part, and never longer than
// the intense part itself, so a tiny week's workout doesn't outgrow the week
function warmupFor(intense: number): number {
  const step = intense < 5 ? 1 : intense < 9 ? 1.5 : 2;
  return Math.min(step, Math.floor(intense * 2) / 2);
}

// Each run's distance before rounding: its share of the week, the workout's intense part with its warm-up and
// cool-down, and an even split of what's left for runs with no share
function plannedDistances(km: number, slots: Slot[], warmup: number): number[] {
  const workout = WORKOUT_INTENSE_SHARE * km + 2 * warmup;
  const set = slots.map((slot) => (slot.kind === "workout" ? workout : slot.share === undefined ? null : slot.share * km));
  const rest = km - set.reduce<number>((sum, d) => sum + (d ?? 0), 0);
  const restCount = set.filter((d) => d === null).length;
  return set.map((d) => d ?? Math.max(0, rest / restCount));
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

// In a week too small for its runs, a run left with nothing gets 0.5 km from the longest
function atLeastHalfKm(distances: number[]): number[] {
  const result = [...distances];
  for (let i = result.indexOf(0); i !== -1; i = result.indexOf(0)) {
    const longest = result.indexOf(Math.max(...result));
    if (result[longest] <= 0.5) break;
    result[longest] -= 0.5;
    result[i] = 0.5;
  }
  return result;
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

// One week of runs adding up to targetKm (rounded to 0.5 km): the long run, medium and easy runs by their share of
// the week, the workout by its intense part plus warm-up and cool-down
export function generateWeek(
  weekStart: string,
  targetKm: number,
  runCount: RunCount,
  newId: () => string = () => crypto.randomUUID()
): Run[] {
  const slots: Slot[] = SHAPES[runCount];
  const warmup = warmupFor(WORKOUT_INTENSE_SHARE * targetKm);
  const planned = plannedDistances(targetKm, slots, warmup);
  const plannedTotal = planned.reduce((sum, d) => sum + d, 0);
  const distances = wholeLongRuns(atLeastHalfKm(splitByShares(targetKm, planned.map((d) => d / plannedTotal))));
  return slots.map((slot, i) => ({
    id: newId(),
    name: NAMES[slot.kind],
    date: addDays(weekStart, slot.day),
    distance: distances[i],
    intenseDistance: slot.kind === "workout" ? Math.max(0, distances[i] - 2 * warmup) : 0,
    type: "run",
    runType: RUN_TYPES[slot.kind],
  }));
}
