import { syncActual } from "./actuals";
import { addDays } from "./dates";
import { limits } from "./limits";
import type { PlanSettingsFields } from "./plan-settings";
import type { Activity, ActivityStatus, ActualDistances, Plan, RunType } from "./types";

// A new activity's name, which follows its type until the user renames it
export const DEFAULT_NAMES: Record<RunType | "gym", string> = {
  easy: "Easy run",
  workout: "Workout",
  long: "Long run",
  race: "Race",
  gym: "Gym",
};

// The parts of a plan the plan page edits (and undo/redo tracks)
export type PlanEdits = Pick<
  Plan,
  "name" | "startDate" | "weekCount" | "activities" | "priorWeeklyDistances" | "priorLongestRun" | "blockStarts"
>;

export type PriorWeeks = Pick<Plan, "priorWeeklyDistances" | "priorLongestRun">;

export function replaceDay(edits: PlanEdits, date: string, activities: Activity[]): PlanEdits {
  return { ...edits, activities: [...edits.activities.filter((a) => a.date !== date), ...activities] };
}

export function replaceWeek(edits: PlanEdits, weekStart: string, activities: Activity[]): PlanEdits {
  const weekEnd = addDays(weekStart, 6);
  return {
    ...edits,
    activities: [...edits.activities.filter((a) => a.date < weekStart || a.date > weekEnd), ...activities],
  };
}

export function setActivityStatus(
  edits: PlanEdits,
  activityId: string,
  status: ActivityStatus | undefined
): PlanEdits {
  return {
    ...edits,
    activities: edits.activities.map((a) => (a.id === activityId ? syncActual({ ...a, status }) : a)),
  };
}

// What the log dialog records for one activity: done or missed, what was run (for a done run) and its notes
export type ActivityLog = {
  status: ActivityStatus;
  actual?: ActualDistances;
  notes: string;
};

// Logs one activity in one edit. Only a done run keeps what was run; with none given it's run to plan.
// Notes replace the activity's notes, and blank notes remove them
export function logActivity(edits: PlanEdits, activityId: string, log: ActivityLog): PlanEdits {
  return {
    ...edits,
    activities: edits.activities.map((a) => {
      if (a.id !== activityId) return a;
      const logged: Activity = { ...a, status: log.status };
      if (logged.type === "run") {
        if (log.actual) logged.actual = log.actual;
        else delete logged.actual;
      }
      const notes = log.notes.trim();
      if (notes) logged.notes = notes;
      else delete logged.notes;
      return syncActual(logged);
    }),
  };
}

export function canMoveActivity(edits: PlanEdits, activityId: string, date: string): boolean {
  const activity = edits.activities.find((a) => a.id === activityId);
  if (!activity || activity.date === date) return false;
  return edits.activities.filter((a) => a.date === date).length < limits.maxActivitiesPerDay;
}

export function moveActivity(edits: PlanEdits, activityId: string, date: string): PlanEdits {
  const activity = edits.activities.find((a) => a.id === activityId);
  if (!activity || !canMoveActivity(edits, activityId, date)) return edits;
  return {
    ...edits,
    activities: [...edits.activities.filter((a) => a.id !== activityId), { ...activity, date }],
  };
}

// A block can start on any week except the first, and only one block starts per week
export function canPlaceBlock(edits: PlanEdits, weekStart: string): boolean {
  return weekStart > edits.startDate && !edits.blockStarts.includes(weekStart);
}

export function addBlock(edits: PlanEdits, weekStart: string): PlanEdits {
  if (!canPlaceBlock(edits, weekStart)) return edits;
  return { ...edits, blockStarts: [...edits.blockStarts, weekStart].sort() };
}

export function removeBlock(edits: PlanEdits, weekStart: string): PlanEdits {
  return { ...edits, blockStarts: edits.blockStarts.filter((d) => d !== weekStart) };
}

export function moveBlock(edits: PlanEdits, from: string, to: string): PlanEdits {
  if (!edits.blockStarts.includes(from) || !canPlaceBlock(edits, to)) return edits;
  return { ...edits, blockStarts: edits.blockStarts.map((d) => (d === from ? to : d)).sort() };
}

export function applySettings(edits: PlanEdits, settings: PlanSettingsFields & Pick<Plan, "name">): PlanEdits {
  return { ...edits, ...settings };
}

export function setPriorWeeks(edits: PlanEdits, prior: PriorWeeks): PlanEdits {
  return { ...edits, ...prior };
}
