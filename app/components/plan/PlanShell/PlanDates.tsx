import { formatPlanRange } from "@/lib/format";
import { planEndDate } from "@/lib/plan-settings";

export type PlanDatesProps = {
  startDate: string;
  weekCount: number;
};

// "Dec 7, 2026 – Jan 3, 2027 · 4 weeks"
const PlanDates = ({ startDate, weekCount }: PlanDatesProps) => {
  const weeks = weekCount === 1 ? "week" : "weeks";
  return (
    <>
      {formatPlanRange(startDate, planEndDate(startDate, weekCount))} · {weekCount} {weeks}
    </>
  );
};

export default PlanDates;
