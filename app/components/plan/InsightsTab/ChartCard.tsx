import type { ChartAnswer } from "@/lib/insights";
import ChartHeadline from "../ChartHeadline";

export type ChartCardProps = {
  // The section's id, for links to it (`#long-run`)
  id: string;
  title?: string;
  answer: ChartAnswer;
  // KeySwatch items, where the chart's colours need a key
  keyItems?: React.ReactNode;
  children: React.ReactNode;
};

// A chart card: its name, the answer above it, a key, then the chart
const ChartCard = ({ id, title, answer, keyItems, children }: ChartCardProps) => (
  <section
    id={id}
    data-insight={id}
    className="border-t border-line px-4 md:px-6 py-4"
    style={{ scrollMarginTop: "calc(var(--plan-header) + 8px)" }}
  >
    {title && <h3 className="text-sm font-semibold text-ink-soft">{title}</h3>}
    <div className="mt-0.5">
      <ChartHeadline {...answer} />
    </div>
    {keyItems && <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">{keyItems}</ul>}
    <div className="mt-2">{children}</div>
  </section>
);

export default ChartCard;
