import { config } from "./config";
import { addDays } from "./dates";
import type { Activity } from "./types";

type Slot = { day: number; kind: "long" | "second" | "workout" | "easy" }; // day: 0 = Monday

// Monday is always a rest day. Easy runs share whatever volume is left.
const SHAPES = {
  1: { longShare: 1, slots: [{ day: 6, kind: "long" }] },
  2: { longShare: 0.55, slots: [{ day: 2, kind: "easy" }, { day: 6, kind: "long" }] },
  3: {
    longShare: 0.45,
    slots: [{ day: 2, kind: "workout" }, { day: 4, kind: "easy" }, { day: 6, kind: "long" }],
  },
  4: {
    longShare: 0.35,
    slots: [
      { day: 1, kind: "easy" },
      { day: 2, kind: "workout" },
      { day: 4, kind: "second" },
      { day: 6, kind: "long" },
    ],
  },
  5: {
    longShare: 0.3,
    slots: [
      { day: 1, kind: "easy" },
      { day: 2, kind: "workout" },
      { day: 4, kind: "second" },
      { day: 5, kind: "easy" },
      { day: 6, kind: "long" },
    ],
  },
  6: {
    longShare: 0.27,
    slots: [
      { day: 1, kind: "easy" },
      { day: 2, kind: "workout" },
      { day: 3, kind: "easy" },
      { day: 4, kind: "second" },
      { day: 5, kind: "easy" },
      { day: 6, kind: "long" },
    ],
  },
} satisfies Record<number, { longShare: number; slots: Slot[] }>;

export type RunCount = keyof typeof SHAPES;
export const RUN_COUNTS = Object.keys(SHAPES).map(Number) as RunCount[];

const SECOND_RUN_SHARE_OF_LONG = 0.65;
const WARMUP_SHARE_OF_INTENSE = 0.5;
const WARMUP_MIN = 1;
const WARMUP_MAX = 2;

const NAMES: Record<Slot["kind"], string> = {
  long: "Long run",
  second: "Easy run",
  workout: "Workout",
  easy: "Easy run",
};

function roundHalf(km: number): number {
  return Math.round(km * 2) / 2;
}

function floorHalf(km: number): number {
  return Math.floor(km * 2) / 2;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

// Splits km into n parts in 0.5 km steps that add up exactly, largest first
function splitEvenly(km: number, n: number): number[] {
  const halves = Math.round(km * 2);
  return Array.from({ length: n }, (_, i) => (Math.floor(halves / n) + (i < halves % n ? 1 : 0)) / 2);
}

export function suggestedWeekTarget(chronicDistance: number): number {
  return roundHalf(chronicDistance * config.generatedWeekMultiplier);
}

// The longest run a generated Sunday long run will be compared with: the lookback window before
// that Sunday, ignoring the week itself because generating replaces it. Null when there's none.
export function previousLongestForWeek(
  activities: Activity[],
  weekStart: string,
  planStartDate: string,
  priorLongestRun: number | null
): number | null {
  const windowStart = addDays(weekStart, 6 - config.longRunLookbackWeeks * 7);
  const longest = Math.max(
    windowStart < planStartDate && priorLongestRun !== null ? priorLongestRun : 0,
    ...activities
      .filter((a) => a.type === "run" && a.status !== "missed" && a.date >= windowStart && a.date < weekStart)
      .map((a) => a.distance)
  );
  return longest > 0 ? longest : null;
}

export function longRunCap(previousLongest: number): number {
  const increase = clamp(
    (previousLongest * config.longRunWarningPercent) / 100,
    config.generatedLongRunMinIncrease,
    config.generatedLongRunMaxIncrease
  );
  return floorHalf(previousLongest + increase);
}

// One week of runs adding up to targetKm (rounded to 0.5 km). previousLongest is the longest run
// in the lookback window before this week, or null when there's none, which leaves the long run uncapped.
// If the cap would leave an easy run longer than the long run, those runs are split evenly instead.
export function generateWeek(
  weekStart: string,
  targetKm: number,
  runCount: RunCount,
  previousLongest: number | null,
  newId: () => string = () => crypto.randomUUID()
): Activity[] {
  const target = roundHalf(targetKm);
  const { longShare, slots } = SHAPES[runCount];
  const has = (kind: Slot["kind"]) => slots.some((s) => s.kind === kind);

  const intense = has("workout") ? roundHalf((target * config.generatedIntensePercent) / 100) : 0;
  const warmup = has("workout") ? clamp(roundHalf(intense * WARMUP_SHARE_OF_INTENSE), WARMUP_MIN, WARMUP_MAX) : 0;
  const workout = has("workout") ? intense + 2 * warmup : 0;

  let long = roundHalf(target * longShare);
  if (runCount > 1 && previousLongest !== null) long = Math.min(long, longRunCap(previousLongest));
  const second = has("second") ? roundHalf(long * SECOND_RUN_SHARE_OF_LONG) : 0;

  const easyCount = slots.filter((s) => s.kind === "easy").length;
  let easy = splitEvenly(target - long - second - workout, easyCount);
  if (easy.some((km) => km > long)) {
    [long, ...easy] = splitEvenly(long + easy.reduce((sum, km) => sum + km, 0), easyCount + 1);
  }

  const distances: Record<Exclude<Slot["kind"], "easy">, number> = { long, second, workout };
  return slots.map((slot) => {
    const distance = slot.kind === "easy" ? easy.shift()! : distances[slot.kind];
    return {
      id: newId(),
      name: NAMES[slot.kind],
      date: addDays(weekStart, slot.day),
      distance,
      intenseDistance: slot.kind === "workout" ? intense : 0,
      type: "run",
      runType: slot.kind === "second" ? "easy" : slot.kind,
    };
  });
}
