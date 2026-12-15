import type { ChartAnswer } from "@/lib/insights";

export type ChartHeadlineProps = ChartAnswer;

// The answer above a chart: a label, a big figure and the rest in a line ("This week 12 km builds to 19 km by
// week 13")
const ChartHeadline = ({ label, figure, rest }: ChartHeadlineProps) => (
  <p data-chart-headline className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
    <span className="text-sm font-semibold text-ink">{label}</span>
    <span className="text-2xl font-bold tracking-tight tabular-nums">{figure}</span>
    {rest && <span className="text-sm text-ink-soft">{rest}</span>}
  </p>
);

export default ChartHeadline;
