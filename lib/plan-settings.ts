import { addDays, mondayOf, weeksBetween } from "./dates";
import type { Activity, Plan } from "./types";

export type PlanSettingsFields = Pick<Plan, "startDate" | "weekCount" | "activities" | "blockStarts">;

// The Monday of the plan week containing today, or null when today is outside the plan
export function currentWeekStart(today: string, startDate: string, weekCount: number): string | null {
  if (today < startDate || today > planEndDate(startDate, weekCount)) return null;
  return mondayOf(today);
}

export function planEndDate(startDate: string, weekCount: number): string {
  return addDays(startDate, weekCount * 7 - 1);
}

export function applyPlanSettings(
  current: PlanSettingsFields,
  startDate: string,
  weekCount: number,
  moveActivities: boolean
): { result: PlanSettingsFields; removed: Activity[] } {
  const shiftDays = moveActivities ? weeksBetween(current.startDate, startDate) * 7 : 0;
  const end = addDays(startDate, weekCount * 7);
  const inPlan = (date: string) => date >= startDate && date < end;

  const shifted = current.activities.map((a) =>
    shiftDays === 0 ? a : { ...a, date: addDays(a.date, shiftDays) }
  );
  const blockStarts = current.blockStarts
    .map((d) => addDays(d, shiftDays))
    .filter((d) => d > startDate && d < end);

  return {
    result: {
      startDate,
      weekCount,
      activities: shifted.filter((a) => inPlan(a.date)),
      blockStarts,
    },
    removed: current.activities.filter((_, i) => !inPlan(shifted[i].date)),
  };
}
