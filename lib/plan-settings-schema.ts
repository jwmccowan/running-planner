import { z } from "zod";
import { isIsoDate, isMonday } from "./dates";
import { firstProblem } from "./first-problem";
import { limits } from "./limits";
import type { Plan } from "./types";

// A plan's own settings rules, in one place: New plan and Plan settings check what's typed with them, and the
// server checks a created or saved plan with them (planSettingsProblems). Each message is written to show under
// a field.

// The length is checked as typed, then the name is trimmed, so what's saved is never longer than the limit
export const planNameSchema = z
  .string()
  .max(limits.maxNameLength, `Name must be at most ${limits.maxNameLength} characters`)
  .refine((name) => name.trim() !== "", "Name can't be empty")
  .trim();

export const startDateSchema = z
  .string()
  .refine((date) => isIsoDate(date) && isMonday(date), "Start date must be a Monday");

const weeksMessage = `Weeks must be a whole number from 1 to ${limits.maxWeeks}`;
export const weekCountSchema = z
  .number({ error: weeksMessage })
  .int(weeksMessage)
  .min(1, weeksMessage)
  .max(limits.maxWeeks, weeksMessage);

export type PlanSettingsDraft = Pick<Plan, "name" | "startDate" | "weekCount">;

export type PlanSettingsDraftProblems = Record<keyof PlanSettingsDraft, string | null>;

// What's wrong with each field, or null for a field that's fine
export const planSettingsDraftProblems = (draft: PlanSettingsDraft): PlanSettingsDraftProblems => ({
  name: firstProblem(planNameSchema, draft.name),
  startDate: firstProblem(startDateSchema, draft.startDate),
  weekCount: firstProblem(weekCountSchema, draft.weekCount),
});
