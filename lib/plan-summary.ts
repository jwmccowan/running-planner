import { computeWeekSummaries } from "./calculations";
import { planEndDate } from "./plan-settings";
import type { Activity, Plan, WeekSummary } from "./types";

export type PlanStatus = "current" | "upcoming" | "past";

export type PlanSummary = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  weekCount: number;
  totalDistance: number;
  weeks: WeekSummary[];
  activities: Activity[]; // sorted by date
};

export function summarizePlan(plan: Plan): PlanSummary {
  const weeks = computeWeekSummaries(
    plan.activities,
    plan.startDate,
    plan.weekCount,
    plan.priorWeeklyDistances,
    plan.priorLongestRun
  );
  return {
    id: plan.id,
    name: plan.name,
    startDate: plan.startDate,
    endDate: planEndDate(plan.startDate, plan.weekCount),
    weekCount: plan.weekCount,
    totalDistance: weeks.reduce((sum, w) => sum + w.acuteDistance, 0),
    weeks,
    activities: [...plan.activities].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export type ThisWeek = {
  week: WeekSummary;
  number: number; // 1-based week of the plan
  today: Activity[]; // what's on today, missed ones left out
  next: Activity | null; // when there's nothing on today: the next run this week, else the next activity
};

// The week a plan under way is in, and what to run today or next
export function thisWeek(summary: PlanSummary, today: string): ThisWeek | null {
  if (planStatus(summary, today) !== "current") return null;
  const index = summary.weeks.findIndex((w) => today >= w.startDate && today <= w.endDate);
  if (index < 0) return null;
  const week = summary.weeks[index];
  const todays = summary.activities.filter((a) => a.date === today && a.status !== "missed");
  const upcoming = summary.activities.filter((a) => a.date > today && a.status !== "missed");
  // Gym doesn't count toward load, so it only leads when there's no run left this week
  const nextRun = upcoming.find((a) => a.type === "run" && a.date <= week.endDate);
  return {
    week,
    number: index + 1,
    today: todays,
    next: todays.length > 0 ? null : (nextRun ?? upcoming[0] ?? null),
  };
}

export function planStatus(summary: PlanSummary, today: string): PlanStatus {
  if (today < summary.startDate) return "upcoming";
  if (today > summary.endDate) return "past";
  return "current";
}

const STATUS_ORDER: Record<PlanStatus, number> = { current: 0, upcoming: 1, past: 2 };

// Current and upcoming plans soonest first, then past plans most recent first
export function sortPlanSummaries(summaries: PlanSummary[], today: string): PlanSummary[] {
  return [...summaries].sort((a, b) => {
    const statusA = planStatus(a, today);
    const statusB = planStatus(b, today);
    if (statusA !== statusB) return STATUS_ORDER[statusA] - STATUS_ORDER[statusB];
    if (statusA === "past") return b.endDate.localeCompare(a.endDate);
    return a.startDate.localeCompare(b.startDate);
  });
}
