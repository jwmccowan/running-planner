export type PlanHeaderProps = {
  children: React.ReactNode;
};

// The row under the site header: the plan's name, its tabs on a laptop, and its controls
const PlanHeader = ({ children }: PlanHeaderProps) => (
  <div data-plan-header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 md:px-6 pt-3 pb-3 border-b border-line">
    {children}
  </div>
);

export default PlanHeader;
