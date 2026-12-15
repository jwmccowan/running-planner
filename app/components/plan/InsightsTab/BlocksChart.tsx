import { formatDistance } from "@/lib/format";
import { blockSpans, blocksAnswer, type BlockSpan } from "@/lib/insights";
import type { WeekState } from "@/lib/week-state";
import { usePlan } from "../plan-context";
import WeekChart, { ChartText } from "../WeekChart";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

// A block is run once all its weeks are, under way while it holds this week
const blockState = (block: BlockSpan, states: WeekState[]): WeekState => {
  const weeks = states.slice(block.start, block.end + 1);
  if (weeks.every((s) => s === "past")) return "past";
  return weeks.includes("now") ? "now" : "future";
};

const BAR_FILL = { past: "fill-done", now: "fill-faint", future: "fill-future" } satisfies Record<WeekState, string>;
const NUMBER_FILL = { past: "fill-paper", now: "fill-paper", future: "fill-ink-soft" } satisfies Record<WeekState, string>;

// Blocks: one bar per block, as wide as its weeks and as high as its average week
const BlocksChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, blocks, currentWeek, openWeek } = usePlan();
  const states = useWeekStates();
  const spans = blockSpans(summaries, blocks);
  const max = Math.max(1, ...spans.map((b) => b.average)) * 1.04;

  const weekLabel = (i: number) => {
    const b = spans.find((sp) => i >= sp.start && i <= sp.end);
    return `${weekTitle(summaries[i], i)}, block ${b?.number}: ${formatDistance(Math.round(b?.average ?? 0))} a week on average. Open week`;
  };

  return (
    <ChartCard id="blocks" title="Blocks" answer={blocksAnswer(spans)}>
      <WeekChart
        weeks={summaries.length}
        height={92}
        top={18}
        focus={focus}
        currentWeek={currentWeek}
        label="Average week in each block"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (km / max) * f.plotHeight;
          return spans.map((b) => {
            const x0 = f.x(b.start) + 3;
            const x1 = f.x(b.end + 1) - 3;
            const state = blockState(b, states);
            const focused = focus !== null && focus >= b.start && focus <= b.end;
            return (
              <g key={b.startDate}>
                <rect
                  x={x0}
                  y={y(b.average)}
                  width={Math.max(1, x1 - x0)}
                  height={f.bottom - y(b.average)}
                  rx={3}
                  className={BAR_FILL[state]}
                />
                <ChartText x={(x0 + x1) / 2} y={y(b.average) - 5} weight={focused ? 700 : 600} className="fill-ink">
                  {`${Math.round(b.average)}${b.number === 1 ? " km" : ""}`}
                </ChartText>
                {x1 - x0 > 26 && (
                  <text x={(x0 + x1) / 2} y={f.bottom - 6} fontSize={10.5} textAnchor="middle" className={NUMBER_FILL[state]}>
                    {b.number}
                  </text>
                )}
              </g>
            );
          });
        }}
      </WeekChart>
    </ChartCard>
  );
};

export default BlocksChart;
