import { formatDistance } from "@/lib/format";
import { mixAnswer, runTypeShares } from "@/lib/insights";
import type { RunType } from "@/lib/types";
import { usePlan } from "../plan-context";
import WeekChart from "../WeekChart";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import KeySwatch from "./KeySwatch";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

// The run types, bottom to top, in their colours: run, still to come, and the key
const MIX: { type: RunType; name: string; solid: string; pale: string; swatch: string }[] = [
  { type: "long", name: "Long", solid: "fill-long", pale: "fill-long-pale", swatch: "bg-long" },
  { type: "easy", name: "Easy", solid: "fill-easy", pale: "fill-easy-pale", swatch: "bg-easy" },
  { type: "workout", name: "Workout", solid: "fill-workout", pale: "fill-workout-pale", swatch: "bg-workout" },
  { type: "race", name: "Race", solid: "fill-race", pale: "fill-race-pale", swatch: "bg-race" },
];

// Run types: each week's distance by run type, stacked
const MixChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, currentWeek, openWeek } = usePlan();
  const states = useWeekStates();
  const { hasRaces } = runTypeShares(summaries);
  const keyed = MIX.filter((m) => m.type !== "race" || hasRaces);
  const max = Math.max(1, ...summaries.map((s) => s.acuteDistance)) * 1.04;

  const weekLabel = (i: number) => {
    const s = summaries[i];
    const types = MIX.filter((m) => s.distanceByType[m.type] > 0)
      .map((m) => `${m.name.toLowerCase()} ${formatDistance(s.distanceByType[m.type])}`)
      .join(", ");
    return `${weekTitle(s, i)}: ${types || "no running"}. Open week`;
  };

  return (
    <ChartCard
      id="mix"
      title="Run types"
      answer={mixAnswer(summaries)}
      keyItems={
        <>
          {keyed.map((m) => (
            <KeySwatch key={m.type} className={m.swatch}>
              {m.name}
            </KeySwatch>
          ))}
          <li className="text-muted">pale: still to come</li>
        </>
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={100}
        top={8}
        focus={focus}
        currentWeek={currentWeek}
        label="Distance by run type, each week"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) =>
          summaries.map((s, i) => {
            let base = f.bottom;
            const bx = f.cx(i) - f.barWidth / 2;
            const future = states[i] === "future";
            return (
              <g key={i}>
                {MIX.map((m) => {
                  const h = (f.plotHeight * s.distanceByType[m.type]) / max;
                  if (h <= 0) return null;
                  base -= h;
                  return (
                    <rect
                      key={m.type}
                      x={bx}
                      y={base + 1}
                      width={f.barWidth}
                      height={Math.max(1, h - 1)}
                      className={future ? m.pale : m.solid}
                    />
                  );
                })}
              </g>
            );
          })
        }
      </WeekChart>
    </ChartCard>
  );
};

export default MixChart;
