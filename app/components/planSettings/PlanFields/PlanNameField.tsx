import { useId } from "react";
import { limits } from "@/lib/limits";
import FieldProblem from "./FieldProblem";

export type PlanNameFieldProps = {
  value: string;
  onChange: (value: string) => void;
  // Not shown while the field is empty, so a new plan doesn't open with a complaint
  problem: string | null;
  autoFocus?: boolean;
};

const PlanNameField = ({ value, onChange, problem, autoFocus }: PlanNameFieldProps) => {
  const id = useId();
  return (
    <>
      <div className="flex gap-3 items-center">
        <label htmlFor={id} className="text-muted w-24">
          Name
        </label>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          maxLength={limits.maxNameLength}
          className="flex-1 min-w-0 border border-line-strong rounded px-2 py-0.5 text-sm"
        />
      </div>
      {value !== "" && problem && <FieldProblem>{problem}</FieldProblem>}
    </>
  );
};

export default PlanNameField;
