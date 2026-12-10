import type { PlanEdits } from "@/lib/plan-edits";
import type { Plan } from "@/lib/types";

// The parts of a plan that are edited and saved; its id and version stay with the shell
export const toEdits = (plan: Plan): PlanEdits => ({
  name: plan.name,
  startDate: plan.startDate,
  weekCount: plan.weekCount,
  activities: plan.activities,
  priorWeeklyDistances: plan.priorWeeklyDistances ?? [],
  priorLongestRun: plan.priorLongestRun ?? null,
  blockStarts: plan.blockStarts ?? [],
});
