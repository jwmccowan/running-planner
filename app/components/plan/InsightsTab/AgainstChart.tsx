import { asPlannedPercent, formatPercentOf, percentOfAverage } from "@/lib/big-steps";
import { config } from "@/lib/config";
import { againstAnswer } from "@/lib/insights";
import { acuteLevel, acuteLevelWords, isBigStep } from "@/lib/levels";
import { usePlan } from "../plan-context";
import WeekChart, { ChartText } from "../WeekChart";
import AgainstWeek from "./AgainstWeek";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import KeySwatch from "./KeySwatch";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

// Against the last four: each week as a percentage of its 4-week average, on the ideal range's band
const AgainstChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, currentWeek, openWeek } = usePlan();
  const states = useWeekStates();
  const percents = summaries.map(percentOfAverage);
  const asPlanned = summaries.map(asPlannedPercent);
  const compared = percents.filter((p) => p !== null);
  const focusPercent = focus !== null ? percents[focus] : null;

  const weekLabel = (i: number) => {
    const s = summaries[i];
    const percent = percents[i];
    const against =
      percent === null
        ? "no earlier weeks"
        : `${formatPercentOf(percent)} of its ${s.chronicWeeks}-week average, ${acuteLevelWords(s)}`;
    return `${weekTitle(s, i)}: ${against}. Open week`;
  };

  return (
    <ChartCard
      id="against"
      title="Against the last four"
      answer={againstAnswer(summaries, states, currentWeek)}
      keyItems={
        asPlanned.some((p) => p !== null) ? (
          <>
            <KeySwatch className="bg-done" shape="dot">
              as run
            </KeySwatch>
            <KeySwatch className="border-faint" shape="ring">
              as planned, where earlier weeks were lighter
            </KeySwatch>
          </>
        ) : undefined
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={118}
        top={12}
        focus={focus}
        currentWeek={currentWeek}
        label="Each week against its 4-week average"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          if (compared.length === 0) {
            return (
              <ChartText x={f.right / 2} y={f.height / 2}>
                Add prior weeks to compare
              </ChartText>
            );
          }
          // Percentages of the average; the scale runs from 50% to past the biggest week, and lower weeks sit at its foot
          const lo = 50;
          const hi = Math.max(150, ...compared) + 6;
          const y = (percent: number) => f.top + f.plotHeight - ((Math.max(percent, 53) - lo) / (hi - lo)) * f.plotHeight;
          const bandTop = y(config.acuteRangeHigh * 100);
          const bandBottom = y(config.acuteRangeLow * 100);
          const focusLabelY =
            focus !== null && focusPercent !== null
              ? y(focusPercent) + (focusPercent >= 100 ? -(isBigStep(summaries[focus]) ? 13 : 8) : 16)
              : 0;
          return (
            <>
              <rect x={0} y={bandTop} width={f.right + 4} height={bandBottom - bandTop} className="fill-band" />
              <line x1={0} x2={f.right + 4} y1={y(100)} y2={y(100)} className="stroke-line-strong" />
              {summaries.map((s, i) => {
                const percent = percents[i];
                if (percent === null) return null;
                const planned = asPlanned[i];
                return (
                  <AgainstWeek
                    key={i}
                    x={f.cx(i)}
                    averageY={y(100)}
                    y={y(percent)}
                    plannedY={planned !== null ? y(planned) : null}
                    level={acuteLevel(s)}
                    state={states[i]}
                  />
                );
              })}
              <ChartText x={f.width - 2} y={bandTop + 4} anchor="end">{`${Math.round(config.acuteRangeHigh * 100)}%`}</ChartText>
              <ChartText x={f.width - 2} y={y(100) + 4} anchor="end">
                100%
              </ChartText>
              <ChartText x={f.width - 2} y={bandBottom + 4} anchor="end">{`${Math.round(config.acuteRangeLow * 100)}%`}</ChartText>
              {focus !== null && focusPercent !== null && (
                <ChartText
                  x={Math.min(Math.max(f.cx(focus), 18), f.right - 18)}
                  y={focusLabelY}
                  weight={600}
                  className="fill-ink"
                >
                  {formatPercentOf(focusPercent)}
                </ChartText>
              )}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
};

export default AgainstChart;
