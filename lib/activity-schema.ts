import { z } from "zod";
import { DISTANCE_UNIT } from "./format";
import { limits } from "./limits";

// An activity's own rules, in one place: the forms that edit one (the day editor, the log dialog) check what's
// typed with them, the server checks every activity of a saved plan with them (planProblems), and Claude's tools
// take their input through them. Each message is written to show under a field. Rules that span activities (a
// date inside the plan, a day's limit, unique ids) are planProblems'.

const kmRange = `0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`;

export const activityNameSchema = z
  .string()
  .trim()
  .min(1, "Name can't be empty")
  .max(limits.maxNameLength, `Name must be at most ${limits.maxNameLength} characters`);

export const activityNotesSchema = z
  .string()
  .trim()
  .max(limits.maxNotesLength, `Notes must be at most ${limits.maxNotesLength} characters`);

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

// The first thing wrong with a value, worded for the person who typed it, or null when it's fine
export const firstProblem = (schema: z.ZodType, value: unknown): string | null => {
  const result = schema.safeParse(value);
  return result.success ? null : result.error.issues[0].message;
};
