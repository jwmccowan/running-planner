import PlanNameField from "./PlanNameField";
import PlanStartField from "./PlanStartField";
import PlanWeeksField from "./PlanWeeksField";

export type PlanFieldsProps = { children: React.ReactNode };

// The fields of a plan's settings, which New plan and Plan settings arrange:
// <PlanFields><PlanFields.Name … /><PlanFields.Start … /><PlanFields.Weeks … /></PlanFields>
const PlanFields = ({ children }: PlanFieldsProps) => <div className="flex flex-col gap-3 text-sm">{children}</div>;

PlanFields.Name = PlanNameField;
PlanFields.Start = PlanStartField;
PlanFields.Weeks = PlanWeeksField;

export default PlanFields;
