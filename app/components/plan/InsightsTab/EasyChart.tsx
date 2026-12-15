import { config } from "@/lib/config";
import { formatDistance } from "@/lib/format";
import { easyAnswer } from "@/lib/insights";
import { easyLevel } from "@/lib/levels";
import { usePlan } from "../plan-context";
import WeekChart, { ChartText, Triangle } from "../WeekChart";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import KeySwatch from "./KeySwatch";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

// Easy and intense: each week's easy and intense shares, with the target
const EasyChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, currentWeek, openWeek } = usePlan();
  const states = useWeekStates();
  const focused = focus !== null && summaries[focus].acuteDistance > 0 ? summaries[focus] : null;

  const weekLabel = (i: number) => {
    const s = summaries[i];
    const shares = s.acuteDistance > 0 ? `${Math.round(s.percentEasy)}% easy, ${formatDistance(s.intenseDistance)} intense` : "no running";
    return `${weekTitle(s, i)}: ${shares}. Open week`;
  };

  return (
    <ChartCard
      id="easy"
      title="Easy and intense"
      answer={easyAnswer(summaries)}
      keyItems={
        <>
          <KeySwatch className="bg-easy">easy</KeySwatch>
          <KeySwatch className="bg-workout">intense</KeySwatch>
          <li className="text-muted">pale: still to come</li>
        </>
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={92}
        top={14}
        focus={focus}
        currentWeek={currentWeek}
        label="Easy and intense share of each week"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (pct: number) => f.top + f.plotHeight * (1 - pct / 100);
          const target = y(config.easyTargetPercent);
          return (
            <>
              {summaries.map((s, i) => {
                if (s.acuteDistance <= 0) return null;
                const bx = f.cx(i) - f.barWidth / 2;
                const future = states[i] === "future";
                const e = y(s.percentEasy);
                const gap = e > f.top ? 1 : 0;
                return (
                  <g key={i}>
                    <rect
                      x={bx}
                      y={f.top}
                      width={f.barWidth}
                      height={Math.max(0, e - f.top - gap)}
                      className={future ? "fill-workout-pale" : "fill-workout"}
                    />
                    <rect
                      x={bx}
                      y={e + gap}
                      width={f.barWidth}
                      height={Math.max(0, f.bottom - e - gap)}
                      className={future ? "fill-easy-pale" : "fill-easy"}
                    />
                    {easyLevel(s) === "warning" && <Triangle x={f.cx(i)} y={f.top - 3} className="fill-warning" />}
                  </g>
                );
              })}
              <line x1={0} x2={f.right + 4} y1={target} y2={target} className="stroke-ink" strokeDasharray="3 3" />
              <ChartText x={f.width - 2} y={target + 4} anchor="end" className="fill-ink">{`${config.easyTargetPercent}%`}</ChartText>
              <ChartText x={f.width - 2} y={target + 17} anchor="end">
                target
              </ChartText>
              {focus !== null && focused && (
                <ChartText
                  x={Math.min(Math.max(f.cx(focus), 18), f.right - 18)}
                  y={y(focused.percentEasy) + 14}
                  weight={700}
                  className="fill-ink"
                >
                  {`${Math.round(focused.percentEasy)}%`}
                </ChartText>
              )}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
};

export default EasyChart;
