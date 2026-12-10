import PlanDates from "./PlanDates";

export type PlanTitleProps = {
  name: string;
  startDate: string;
  weekCount: number;
};

// The plan's name, with its dates beneath on a phone
const PlanTitle = ({ name, startDate, weekCount }: PlanTitleProps) => (
  <div className="w-full md:w-auto min-w-0">
    <h1 className="text-xl md:text-lg font-bold tracking-tight leading-tight">{name}</h1>
    <p className="text-sm text-muted md:hidden">
      <PlanDates startDate={startDate} weekCount={weekCount} />
    </p>
  </div>
);

export default PlanTitle;
