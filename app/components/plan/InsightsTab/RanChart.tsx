import { formatDistance } from "@/lib/format";
import { ranAnswer } from "@/lib/insights";
import type { WeekState } from "@/lib/week-state";
import { usePlan } from "../plan-context";
import WeekChart from "../WeekChart";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import KeySwatch from "./KeySwatch";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

const BAR_FILL = { past: "fill-done", now: "fill-volt", future: "fill-future" } satisfies Record<WeekState, string>;

// What you've run: ran solid, still to run pale, this week volt, and the plan behind where you ran less
const RanChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, currentWeek, openWeek } = usePlan();
  const states = useWeekStates();
  const max = Math.max(1, ...summaries.map((s) => Math.max(s.acuteDistance, s.plannedDistance))) * 1.04;

  const weekLabel = (i: number) => {
    const s = summaries[i];
    const distance =
      s.loggedRuns > 0
        ? `ran ${formatDistance(s.ranDistance)} of ${formatDistance(s.plannedDistance)} planned`
        : `${formatDistance(s.acuteDistance)} planned`;
    return `${weekTitle(s, i)}: ${distance}. Open week`;
  };

  return (
    <ChartCard
      id="ran"
      answer={ranAnswer(summaries, currentWeek)}
      keyItems={
        <>
          <KeySwatch className="bg-done">ran</KeySwatch>
          <KeySwatch className="bg-ghost">planned, where you ran less</KeySwatch>
          <KeySwatch className="bg-future">still to run</KeySwatch>
        </>
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={104}
        focus={focus}
        currentWeek={currentWeek}
        label="What you've run, by week"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (Math.min(km, max) / max) * f.plotHeight;
          const rx = Math.min(3, f.barWidth / 3);
          return summaries.map((s, i) => {
            const bx = f.cx(i) - f.barWidth / 2;
            const ranLess = states[i] !== "future" && s.plannedDistance - s.acuteDistance > 0.5;
            const height = Math.max(s.acuteDistance > 0 ? 1 : 0, f.bottom - y(s.acuteDistance));
            return (
              <g key={i}>
                {ranLess && (
                  <rect
                    x={bx}
                    y={y(s.plannedDistance)}
                    width={f.barWidth}
                    height={f.bottom - y(s.plannedDistance)}
                    rx={rx}
                    className="fill-ghost"
                  />
                )}
                <rect x={bx} y={y(s.acuteDistance)} width={f.barWidth} height={height} rx={rx} className={BAR_FILL[states[i]]} />
              </g>
            );
          });
        }}
      </WeekChart>
    </ChartCard>
  );
};

export default RanChart;
