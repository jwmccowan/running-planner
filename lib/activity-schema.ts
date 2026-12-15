import { z } from "zod";
import { DISTANCE_UNIT } from "./format";
import { limits } from "./limits";

// An activity's own rules, in one place: the forms that edit one (the day editor, the log dialog) check what's
// typed with them, the server checks every activity of a saved plan with them (planProblems), and Claude's tools
// take their input through them. Each message is written to show under a field. Rules that span activities (a
// date inside the plan, a day's limit, unique ids) are planProblems'.

const kmRange = `0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`;

// Lengths are checked as typed, then trimmed, so what's saved is never longer than the limit
export const activityNameSchema = z
  .string()
  .max(limits.maxNameLength, `Name must be at most ${limits.maxNameLength} characters`)
  .refine((name) => name.trim() !== "", "Name can't be empty")
  .trim();

export const activityNotesSchema = z
  .string()
  .max(limits.maxNotesLength, `Notes must be at most ${limits.maxNotesLength} characters`)
  .trim();

// A distance in km, e.g. kmSchema("Distance run")
export const kmSchema = (label: string) => {
  const message = `${label} must be ${kmRange}`;
  return z.number({ error: message }).min(0, message).max(limits.maxActivityDistanceKm, message);
};

// A distance and how much of it is intense, which can't be more than the distance
const distancesSchema = (label: string, intenseLabel: string) =>
  z
    .object({ distance: kmSchema(label), intenseDistance: kmSchema(intenseLabel) })
    .refine((d) => d.intenseDistance <= d.distance, {
      message: `${intenseLabel} can't be more than the ${label.toLowerCase()}`,
      path: ["intenseDistance"],
    });

// A run's plan
export const plannedDistancesSchema = distancesSchema("Distance", "Intense distance");

// What was run, on a done run
export const ranDistancesSchema = distancesSchema("Distance run", "Intense distance run");
