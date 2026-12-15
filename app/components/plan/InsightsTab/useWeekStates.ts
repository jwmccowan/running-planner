import { weekState, type WeekState } from "@/lib/week-state";
import { usePlan } from "../plan-context";

// Each week's state against today, for drawing what's been run solid and what's to come pale
export const useWeekStates = (): WeekState[] => {
  const { summaries, today, currentWeek } = usePlan();
  return summaries.map((s, i) => weekState(s, i, today, currentWeek));
};
