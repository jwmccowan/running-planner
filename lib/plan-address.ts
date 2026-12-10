import { isIsoDate, mondayOf, weeksBetween } from "./dates";
import { planEndDate } from "./plan-settings";

// What a plan's address opens: a week's sheet (?week=9, counted from 1) or a day's editor (?day=2027-01-24),
// as the week's index and the day. A day names its week, so with both the day wins
export type PlanAddress = { week: number | null; day: string | null };

// The index of the plan week a date is in, or null for a date outside the plan
export const weekIndexOf = (date: string, startDate: string, weekCount: number): number | null => {
  if (date < startDate || date > planEndDate(startDate, weekCount)) return null;
  return weeksBetween(startDate, mondayOf(date));
};

// Reads the address's week and day, ignoring any outside the plan or not a real week or date
export const readPlanAddress = (
  params: Pick<URLSearchParams, "get">,
  startDate: string,
  weekCount: number
): PlanAddress => {
  const day = params.get("day");
  const dayWeek = isIsoDate(day) ? weekIndexOf(day, startDate, weekCount) : null;
  if (day !== null && dayWeek !== null) return { week: dayWeek, day };

  const week = Number(params.get("week"));
  const inPlan = Number.isInteger(week) && week >= 1 && week <= weekCount;
  return { week: inPlan ? week - 1 : null, day: null };
};

export const weekAddress = (path: string, week: number): string => `${path}?week=${week + 1}`;

export const dayAddress = (path: string, date: string): string => `${path}?day=${date}`;
