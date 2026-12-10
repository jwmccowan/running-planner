import type { PlanTabName } from "../plan-context";

export const PLAN_TABS: { tab: PlanTabName; label: string }[] = [
  { tab: "today", label: "Today" },
  { tab: "plan", label: "Plan" },
  { tab: "insights", label: "Insights" },
];

// A tab's address, keeping the open week where it should come along
export type TabHref = (tab: PlanTabName, week?: number | null, hash?: string) => string;
