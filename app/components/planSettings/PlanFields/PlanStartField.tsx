import { useId } from "react";
import { formatShortDate } from "@/lib/format";
import FieldProblem from "./FieldProblem";

export type PlanStartFieldProps = {
  value: string;
  onChange: (value: string) => void;
  problem: string | null;
};

// The plan's first Monday, with its weekday beside it once it is one
const PlanStartField = ({ value, onChange, problem }: PlanStartFieldProps) => {
  const id = useId();
  return (
    <>
      <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
        <label htmlFor={id} className="text-muted w-24">
          Start date
        </label>
        <input
          id={id}
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="border border-line-strong rounded px-2 py-0.5 text-sm"
        />
        {!problem && <span className="text-muted">{formatShortDate(value, { withWeekday: true })}</span>}
      </div>
      {problem && <FieldProblem>{problem}</FieldProblem>}
    </>
  );
};

export default PlanStartField;
