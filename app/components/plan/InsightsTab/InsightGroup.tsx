export type InsightGroupProps = { children: React.ReactNode };

// The heading over a group of charts, e.g. "The build"
const InsightGroup = ({ children }: InsightGroupProps) => (
  <h2 className="px-4 md:px-6 pt-5 pb-1 text-xs font-semibold tracking-wide text-muted">{children}</h2>
);

export default InsightGroup;
