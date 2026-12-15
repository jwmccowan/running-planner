import { plannedDistancesSchema, ranDistancesSchema } from "@/lib/activity-schema";
import { firstProblem } from "@/lib/first-problem";
import { DEFAULT_NAMES, hasDefaultName, withKind, withNotes } from "@/lib/plan-edits";
import type { Activity, ActivityKind, ActivityStatus, RunType } from "@/lib/types";

// An activity as the day editor's fields hold it, with distances as typed
export type DraftActivity = {
  id: string;
  name: string;
  type: "run" | "gym";
  runType: RunType;
  distance: string;
  intenseDistance: string;
  status?: ActivityStatus;
  // What was run, for a done run
  actualDistance: string;
  actualIntenseDistance: string;
  notes: string;
};

export const isDone = (d: DraftActivity) => d.type === "run" && d.status === "completed";
export const draftKind = (d: DraftActivity): ActivityKind => (d.type === "gym" ? "gym" : d.runType);
const km = (value: string) => parseFloat(value) || 0;

// A name that's still the type's default is left blank, so it follows the type and shows as the placeholder
export const toDraft = (a: Activity): DraftActivity => {
  const run = a.type === "run" ? a : null;
  return {
    id: a.id,
    name: hasDefaultName(a) ? "" : a.name,
    type: a.type,
    runType: run ? run.runType : "easy",
    distance: String(run?.distance ?? 0),
    intenseDistance: String(run?.intenseDistance ?? 0),
    status: a.status,
    actualDistance: String(run?.actual?.distance ?? run?.distance ?? 0),
    actualIntenseDistance: String(run?.actual?.intenseDistance ?? run?.intenseDistance ?? 0),
    notes: a.notes ?? "",
  };
};

export const fromDraft = (d: DraftActivity, date: string): Activity => {
  const activity = withKind(
    { id: d.id, name: d.name.trim() || DEFAULT_NAMES[draftKind(d)], date, ...(d.status && { status: d.status }) },
    draftKind(d),
    {
      distance: km(d.distance),
      intenseDistance: km(d.intenseDistance),
      actual: { distance: km(d.actualDistance), intenseDistance: km(d.actualIntenseDistance) },
    }
  );
  return withNotes(activity, d.notes);
};

export const draftProblem = (d: DraftActivity): string | null => {
  if (d.type === "gym") return null;
  const planned = firstProblem(plannedDistancesSchema, { distance: km(d.distance), intenseDistance: km(d.intenseDistance) });
  if (planned || !isDone(d)) return planned;
  return firstProblem(ranDistancesSchema, {
    distance: km(d.actualDistance),
    intenseDistance: km(d.actualIntenseDistance),
  });
};

export const newDraft = (): DraftActivity => ({
  id: crypto.randomUUID(),
  name: "",
  type: "run",
  runType: "easy",
  distance: "0",
  intenseDistance: "0",
  actualDistance: "0",
  actualIntenseDistance: "0",
  notes: "",
});
