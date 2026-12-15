import { syncActual } from "./actuals";
import { addDays } from "./dates";
import { limits } from "./limits";
import { applyPlanSettings, type PlanSettingsChoice } from "./plan-settings";
import {
  activityKind,
  type Activity,
  type ActivityKind,
  type ActivityStatus,
  type ActualDistances,
  type GymSession,
  type Plan,
} from "./types";

// Edits to a plan, shared by the app and Claude's tools so both follow the same rules. Each edit that can be
// refused has a check (canX, or xProblem for the reason) and leaves the plan as it was if called anyway.

// A new activity's name, which follows its type until the user renames it
export const DEFAULT_NAMES: Record<ActivityKind, string> = {
  easy: "Easy run",
  workout: "Workout",
  long: "Long run",
  race: "Race",
  gym: "Gym",
};

// Why an edit can't be made
export type EditProblem =
  | "outside-plan"
  | "day-full"
  | "same-day"
  | "gym-has-no-distance"
  | "run-needs-distance"
  | "distance-run-needs-done";

// The parts of a plan the plan page edits (and undo/redo tracks)
export type PlanEdits = Pick<
  Plan,
  "name" | "startDate" | "weekCount" | "activities" | "priorWeeklyDistances" | "priorLongestRun" | "blockStarts"
>;

export type PriorWeeks = Pick<Plan, "priorWeeklyDistances" | "priorLongestRun">;

export function hasDefaultName(activity: Activity): boolean {
  return activity.name === DEFAULT_NAMES[activityKind(activity)];
}

// Notes are trimmed, and blank notes are no notes
export function withNotes(activity: Activity, notes: string): Activity {
  const trimmed = notes.trim();
  if (trimmed) return { ...activity, notes: trimmed };
  const withoutNotes = { ...activity };
  delete withoutNotes.notes;
  return withoutNotes;
}

export type RunDistances = { distance: number; intenseDistance: number; actual?: ActualDistances };

// An activity of the given kind. Gym sessions have no distance, and only done runs keep a distance run
// (see syncActual)
export function withKind(base: Omit<GymSession, "type">, kind: ActivityKind, distances: RunDistances): Activity {
  if (kind === "gym") return { ...base, type: "gym" };
  return syncActual({ ...base, ...distances, type: "run", runType: kind });
}

// Whether distances given for an activity of this kind make sense: a run needs one, gym can't have one
export function distanceProblem(
  kind: ActivityKind,
  given: { distance?: number; intenseDistance?: number; actual?: Partial<ActualDistances> }
): EditProblem | null {
  const givesDistance = given.distance !== undefined || given.intenseDistance !== undefined || given.actual !== undefined;
  if (kind === "gym") return givesDistance ? "gym-has-no-distance" : null;
  return given.distance === undefined ? "run-needs-distance" : null;
}

// A day that can take one more activity: inside the plan, and not full
export function dayProblem(edits: PlanEdits, date: string): EditProblem | null {
  if (date < edits.startDate || date >= addDays(edits.startDate, edits.weekCount * 7)) return "outside-plan";
  if (edits.activities.filter((a) => a.date === date).length >= limits.maxActivitiesPerDay) return "day-full";
  return null;
}

export function addActivity(edits: PlanEdits, activity: Activity): PlanEdits {
  if (dayProblem(edits, activity.date)) return edits;
  return { ...edits, activities: [...edits.activities, activity] };
}

export function deleteActivity(edits: PlanEdits, activityId: string): PlanEdits {
  return { ...edits, activities: edits.activities.filter((a) => a.id !== activityId) };
}

// Changes to one activity. Only the given fields change; the rest are kept
export type ActivityChanges = {
  kind?: ActivityKind;
  name?: string;
  distance?: number; // planned
  intenseDistance?: number; // planned
  status?: ActivityStatus | "planned";
  actual?: Partial<ActualDistances>; // what was run, for a done run
  notes?: string; // replaces the notes; blank clears them
};

export function changeProblem(activity: Activity, changes: ActivityChanges): EditProblem | null {
  const kind = changes.kind ?? activityKind(activity);
  const planned = activity.type === "run" ? activity.distance : undefined;
  const problem = distanceProblem(kind, {
    distance: changes.distance ?? (kind === "gym" ? undefined : planned),
    intenseDistance: changes.intenseDistance,
    actual: changes.actual,
  });
  if (problem) return problem;
  const status = changes.status ?? activity.status;
  if (changes.actual && status !== "completed") return "distance-run-needs-done";
  return null;
}

// Changing the plan of a done run keeps what was run, and a run only now marked done was run to plan
export function changeActivity(activity: Activity, changes: ActivityChanges): Activity {
  if (changeProblem(activity, changes)) return activity;
  const kind = changes.kind ?? activityKind(activity);
  const status = changes.status === undefined ? activity.status : changes.status === "planned" ? undefined : changes.status;
  const oldRun = activity.type === "run" ? activity : null;
  const distance = changes.distance ?? oldRun?.distance ?? 0;
  const intenseDistance = changes.intenseDistance ?? oldRun?.intenseDistance ?? 0;
  const ran = oldRun?.actual ?? { distance, intenseDistance };
  const changed = withKind(
    {
      id: activity.id,
      date: activity.date,
      name: changes.name ?? (hasDefaultName(activity) ? DEFAULT_NAMES[kind] : activity.name),
      ...(status && { status }),
      ...(activity.notes && { notes: activity.notes }),
    },
    kind,
    {
      distance,
      intenseDistance,
      actual: {
        distance: changes.actual?.distance ?? ran.distance,
        intenseDistance: changes.actual?.intenseDistance ?? ran.intenseDistance,
      },
    }
  );
  return changes.notes === undefined ? changed : withNotes(changed, changes.notes);
}

export function updateActivity(edits: PlanEdits, activityId: string, changes: ActivityChanges): PlanEdits {
  return {
    ...edits,
    activities: edits.activities.map((a) => (a.id === activityId ? changeActivity(a, changes) : a)),
  };
}

// What the day editor changed on one day: the activities added, those changed (as they are now) and the ids of
// those removed. Sent rather than the day's new list, so an activity it didn't change is left as it is
export type DayChanges = { added: Activity[]; changed: Activity[]; removed: string[] };

// Objects with their keys in order, so an activity rebuilt from a form compares equal to the one it came from
const sortedKeys = (_key: string, value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : value;
const sameActivity = (a: Activity, b: Activity) => JSON.stringify(a, sortedKeys) === JSON.stringify(b, sortedKeys);

export function dayChanges(before: Activity[], after: Activity[]): DayChanges {
  const was = new Map(before.map((a) => [a.id, a]));
  const kept = new Set(after.map((a) => a.id));
  return {
    added: after.filter((a) => !was.has(a.id)),
    changed: after.filter((a) => {
      const old = was.get(a.id);
      return old !== undefined && !sameActivity(old, a);
    }),
    removed: before.filter((a) => !kept.has(a.id)).map((a) => a.id),
  };
}

export function hasDayChanges(changes: DayChanges): boolean {
  return changes.added.length > 0 || changes.changed.length > 0 || changes.removed.length > 0;
}

// Applies the day editor's changes. Changed activities stay in their place on the day and added ones go last;
// one removed or deleted elsewhere is left alone, and an addition past the day's limit is dropped
export function editDay(edits: PlanEdits, date: string, changes: DayChanges): PlanEdits {
  if (!hasDayChanges(changes)) return edits;
  const removed = new Set(changes.removed);
  const changed = new Map(changes.changed.map((a) => [a.id, a]));
  const activities = edits.activities
    .filter((a) => a.date !== date || !removed.has(a.id))
    .map((a) => {
      const now = a.date === date ? changed.get(a.id) : undefined;
      return now ? { ...now, date } : a;
    });
  return changes.added.reduce((plan, a) => addActivity(plan, { ...a, date }), { ...edits, activities });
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
      return syncActual(withNotes(logged, log.notes));
    }),
  };
}

export function moveProblem(edits: PlanEdits, activity: Activity, date: string): EditProblem | null {
  if (activity.date === date) return "same-day";
  return dayProblem(edits, date);
}

export function canMoveActivity(edits: PlanEdits, activityId: string, date: string): boolean {
  const activity = edits.activities.find((a) => a.id === activityId);
  return activity !== undefined && moveProblem(edits, activity, date) === null;
}

// A moved activity goes last on its new day
export function moveActivity(edits: PlanEdits, activityId: string, date: string): PlanEdits {
  const activity = edits.activities.find((a) => a.id === activityId);
  if (!activity || !canMoveActivity(edits, activityId, date)) return edits;
  return {
    ...edits,
    activities: [...edits.activities.filter((a) => a.id !== activityId), { ...activity, date }],
  };
}

// The activities marked done or missed in a week. Generating replaces the whole week, so it's refused while
// there are any: what was run would be lost
export function loggedInWeek(edits: PlanEdits, weekStart: string): Activity[] {
  const weekEnd = addDays(weekStart, 6);
  return edits.activities.filter((a) => a.date >= weekStart && a.date <= weekEnd && a.status !== undefined);
}

export function applyGeneratedWeek(edits: PlanEdits, weekStart: string, generated: Activity[]): PlanEdits {
  if (loggedInWeek(edits, weekStart).length > 0) return edits;
  return replaceWeek(edits, weekStart, generated);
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

// Applies what was chosen in Plan settings to the plan as it is: activities and blocks move with the start
// date or stay on their dates, and those that end up outside the plan are removed (see applyPlanSettings)
export function changeSettings(edits: PlanEdits, choice: PlanSettingsChoice): PlanEdits {
  const { result } = applyPlanSettings(edits, choice.startDate, choice.weekCount, choice.moveActivities);
  return { ...edits, ...result, name: choice.name };
}

export function setPriorWeeks(edits: PlanEdits, prior: PriorWeeks): PlanEdits {
  return { ...edits, ...prior };
}
