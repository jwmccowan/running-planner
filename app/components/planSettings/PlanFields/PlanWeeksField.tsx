import { useId } from "react";
import { formatShortDate } from "@/lib/format";
import { limits } from "@/lib/limits";
import FieldProblem from "./FieldProblem";

export type PlanWeeksFieldProps = {
  value: string;
  onChange: (value: string) => void;
  problem: string | null;
  // The plan's last Sunday, once the start date and weeks make one
  endDate: string | null;
};

const PlanWeeksField = ({ value, onChange, problem, endDate }: PlanWeeksFieldProps) => {
  const id = useId();
  return (
    <>
      <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
        <label htmlFor={id} className="text-muted w-24">
          Weeks
        </label>
        <input
          id={id}
          type="number"
          min={1}
          max={limits.maxWeeks}
          step={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
        />
        {endDate && <span className="text-muted">Ends {formatShortDate(endDate, { withWeekday: true })}</span>}
      </div>
      {problem && <FieldProblem>{problem}</FieldProblem>}
    </>
  );
};

export default PlanWeeksField;
