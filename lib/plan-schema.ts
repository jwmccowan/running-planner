import { z } from "zod";
import { isIsoDate } from "./dates";
import { ACTIVITY_STATUSES, RUN_TYPES, type Plan } from "./types";

// The shape of a plan arriving from outside the server: a server action's arguments or Claude's tool inputs.
// The rules (limits, dates inside the plan) are planProblems' job, once the shape is right.

export const isoDate = z.string().refine(isIsoDate, "Use a real date, YYYY-MM-DD");

const activityFields = {
  id: z.string(),
  name: z.string(),
  date: isoDate,
  status: z.enum(ACTIVITY_STATUSES).optional(),
  notes: z.string().optional(),
};

// A gym session has no distance fields, so a distance sent with one (e.g. by a tab opened before gym sessions
// lost theirs) is dropped rather than refused
const activitySchema = z.discriminatedUnion("type", [
  z.object({
    ...activityFields,
    type: z.literal("run"),
    runType: z.enum(RUN_TYPES),
    distance: z.number(),
    intenseDistance: z.number(),
    actual: z.object({ distance: z.number(), intenseDistance: z.number() }).optional(),
  }),
  z.object({ ...activityFields, type: z.literal("gym") }),
]);

export const planSettingsSchema = z.object({
  name: z.string(),
  startDate: isoDate,
  weekCount: z.number(),
});

export const planSchema = planSettingsSchema.extend({
  id: z.string(),
  activities: z.array(activitySchema),
  priorWeeklyDistances: z.array(z.number()),
  priorLongestRun: z.number().nullable(),
  blockStarts: z.array(isoDate),
  version: z.number().int(),
}) satisfies z.ZodType<Plan>;
