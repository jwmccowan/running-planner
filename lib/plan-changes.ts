import { syncActual } from "./actuals";
import type { PlanEdits } from "./plan-edits";
import { planProblems } from "./plan-validation";
import type { Activity, ActivityStatus, RunType } from "./types";

// Edits as changes. Each change says what it sets and what that replaced, so the server can apply it to the latest
// plan (applyChanges in lib/plan-store.ts) and keep it as history. A change whose before-values no longer match,
// because someone changed the same thing since, is rejected rather than overwriting their edit.
// See PLAN.md, "Changes with history".

// An activity's fields as flat values, null where unset, so before- and after-values compare with === and survive
// JSON, which drops undefined
export type ActivityFields = {
  name: string;
  date: string;
  type: "run" | "gym";
  runType: RunType | null;
  distance: number | null;
  intenseDistance: number | null;
  status: ActivityStatus | null;
  actualDistance: number | null;
  actualIntenseDistance: number | null;
  notes: string | null;
};

export type PlanFields = Omit<PlanEdits, "activities">;

// A move is an update of the activity's date. A removal carries the whole activity, so it's rejected if the
// activity was changed since, rather than throwing that change away
export type Change =
  | { kind: "activity.add"; activity: Activity }
  | { kind: "activity.update"; id: string; before: Partial<ActivityFields>; after: Partial<ActivityFields> }
  | { kind: "activity.remove"; activity: Activity }
  | { kind: "plan.update"; before: Partial<PlanFields>; after: Partial<PlanFields> };

// One action's changes, applied all or nothing, with a label for the history ("Moved Long run to Sat").
// batchId is the sender's, unique within the plan, so a save retried after a lost reply isn't applied twice
export type Batch = { batchId: string; label: string; changes: Change[] };

export type BatchResult<P extends PlanEdits> = { plan: P } | { problem: string };

export function activityFields(activity: Activity): ActivityFields {
  const run = activity.type === "run" ? activity : null;
  return {
    name: activity.name,
    date: activity.date,
    type: activity.type,
    runType: run?.runType ?? null,
    distance: run?.distance ?? null,
    intenseDistance: run?.intenseDistance ?? null,
    status: activity.status ?? null,
    actualDistance: run?.actual?.distance ?? null,
    actualIntenseDistance: run?.actual?.intenseDistance ?? null,
    notes: activity.notes ?? null,
  };
}

function fromFields(id: string, fields: ActivityFields): Activity {
  const base = {
    id,
    name: fields.name,
    date: fields.date,
    ...(fields.status && { status: fields.status }),
    ...(fields.notes && { notes: fields.notes }),
  };
  if (fields.type === "gym") return { ...base, type: "gym" };
  return {
    ...base,
    type: "run",
    runType: fields.runType ?? "easy",
    distance: fields.distance ?? 0,
    intenseDistance: fields.intenseDistance ?? 0,
    ...(fields.actualDistance !== null &&
      fields.actualIntenseDistance !== null && {
        actual: { distance: fields.actualDistance, intenseDistance: fields.actualIntenseDistance },
      }),
  };
}

function planFields(plan: PlanEdits): PlanFields {
  return {
    name: plan.name,
    startDate: plan.startDate,
    weekCount: plan.weekCount,
    priorWeeklyDistances: plan.priorWeeklyDistances,
    priorLongestRun: plan.priorLongestRun,
    blockStarts: plan.blockStarts,
  };
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => v === b[i]);
  return a === b;
}

function pick<T extends object>(from: T, keys: (keyof T)[]): Partial<T> {
  return Object.fromEntries(keys.map((key) => [key, from[key]])) as Partial<T>;
}

function changedFields<T extends object>(prev: T, next: T): { before: Partial<T>; after: Partial<T> } | null {
  const keys = (Object.keys(next) as (keyof T)[]).filter((key) => !sameValue(prev[key], next[key]));
  return keys.length === 0 ? null : { before: pick(prev, keys), after: pick(next, keys) };
}

// Notes aren't checked: when two people edit one note, the later save wins
function stillMatches<T extends object>(current: T, before: Partial<T>): boolean {
  return (Object.keys(before) as (keyof T)[]).every((key) => key === "notes" || sameValue(current[key], before[key]));
}

// The changes that turn one plan into another: removals, then the plan's own fields, then updates and additions
export function diffPlans(prev: PlanEdits, next: PlanEdits): Change[] {
  const prevById = new Map(prev.activities.map((a) => [a.id, a]));
  const nextIds = new Set(next.activities.map((a) => a.id));
  const removals = prev.activities
    .filter((a) => !nextIds.has(a.id))
    .map((activity): Change => ({ kind: "activity.remove", activity }));
  const plan = changedFields(planFields(prev), planFields(next));
  const planChanges: Change[] = plan ? [{ kind: "plan.update", ...plan }] : [];
  const activityChanges = next.activities.flatMap((activity): Change[] => {
    const before = prevById.get(activity.id);
    if (!before) return [{ kind: "activity.add", activity }];
    const changed = changedFields(activityFields(before), activityFields(activity));
    return changed ? [{ kind: "activity.update", id: activity.id, ...changed }] : [];
  });
  return [...removals, ...planChanges, ...activityChanges];
}

// The reason is for the person whose change it was: "Not saved: the activity was deleted elsewhere."
function applyChange<P extends PlanEdits>(plan: P, change: Change): BatchResult<P> {
  if (change.kind === "plan.update") {
    if (!stillMatches(planFields(plan), change.before)) return { problem: "the plan was changed elsewhere" };
    return { plan: { ...plan, ...change.after } };
  }
  if (change.kind === "activity.add") {
    if (plan.activities.some((a) => a.id === change.activity.id)) {
      return { problem: "an activity with the same id is already in the plan" };
    }
    return { plan: { ...plan, activities: [...plan.activities, syncActual(change.activity)] } };
  }

  const id = change.kind === "activity.update" ? change.id : change.activity.id;
  const current = plan.activities.find((a) => a.id === id);
  if (!current) return { problem: "the activity was deleted elsewhere" };
  const fields = activityFields(current);
  const before = change.kind === "activity.update" ? change.before : activityFields(change.activity);
  if (!stillMatches(fields, before)) return { problem: "the activity was changed elsewhere" };

  const others = plan.activities.filter((a) => a.id !== id);
  if (change.kind === "activity.remove") return { plan: { ...plan, activities: others } };
  const updated = syncActual(fromFields(id, { ...fields, ...change.after }));
  // A moved activity goes last on its new day, as it does in the database
  const activities =
    updated.date === current.date ? plan.activities.map((a) => (a.id === id ? updated : a)) : [...others, updated];
  return { plan: { ...plan, activities } };
}

// Applies a batch's changes in order, then checks the plan's rules on the result
export function applyBatch<P extends PlanEdits>(plan: P, batch: Batch): BatchResult<P> {
  let result: BatchResult<P> = { plan };
  for (const change of batch.changes) {
    if ("problem" in result) break;
    result = applyChange(result.plan, change);
  }
  if ("problem" in result) return result;
  const problems = planProblems(result.plan);
  return problems.length > 0 ? { problem: problems.join("; ") } : result;
}
