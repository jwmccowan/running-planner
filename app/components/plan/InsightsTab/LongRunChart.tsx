import { config } from "@/lib/config";
import { formatDistance } from "@/lib/format";
import { isRaceWeek, longestRace, longRunAnswer, peakLongRunWeek } from "@/lib/insights";
import { usePlan } from "../plan-context";
import WeekChart, { ChartText, Triangle } from "../WeekChart";
import ChartCard from "./ChartCard";
import type { InsightChartProps } from "./insightChartProps";
import KeySwatch from "./KeySwatch";
import { longRunSegments } from "./longRunSegments";
import RaceLine from "./RaceLine";
import { useWeekStates } from "./useWeekStates";
import { weekTitle } from "./weekTitle";

// Long run: the longest run each week as a line, ▲ on big steps, races as a diamond and a line at the race's distance
const LongRunChart = ({ focus, onHover }: InsightChartProps) => {
  const { summaries, currentWeek, openWeek, edits, byWeek } = usePlan();
  const states = useWeekStates();
  const race = longestRace(edits.activities);
  const raceWeeks = summaries.map((s) => isRaceWeek(s, byWeek.get(s.startDate) ?? []));
  const peak = peakLongRunWeek(summaries, raceWeeks);
  const values = summaries.map((s) => s.longestRun).filter((v) => v > 0);
  const max = Math.max(1, ...values, race?.distance ?? 0) * 1.06;
  const min = values.length ? Math.min(...values) * 0.7 : 0;
  // The week whose distance is written on the chart: the hovered or open one, else the peak
  const labelled = focus ?? peak;

  const weekLabel = (i: number) => {
    const s = summaries[i];
    const c = s.longestRunCheck;
    const increase = c ? `, ${Math.round(c.increasePercent)}% on your last ${config.longRunLookbackWeeks} weeks` : "";
    return `${weekTitle(s, i)}: longest run ${formatDistance(s.longestRun)}${increase}. Open week`;
  };

  return (
    <ChartCard
      id="long-run"
      title="Long run"
      answer={longRunAnswer(summaries, currentWeek, peak, race)}
      keyItems={
        race ? (
          <>
            <KeySwatch className="border-ink" shape="line">
              longest run each week
            </KeySwatch>
            <KeySwatch className="bg-race rotate-45 !rounded-none">race</KeySwatch>
          </>
        ) : undefined
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={96}
        focus={focus}
        currentWeek={currentWeek}
        label="Longest run each week"
        weekLabel={weekLabel}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (v: number) => f.top + f.plotHeight - ((v - min) / Math.max(1, max - min)) * f.plotHeight;
          const segments = longRunSegments(
            summaries.map((s, i) =>
              s.longestRun > 0 ? { x: f.cx(i), y: y(s.longestRun), future: states[i] === "future" } : null
            )
          );
          const shown = summaries[labelled];
          const shownFlagged = shown?.longestRunCheck && shown.longestRunCheck.level !== "ok";
          return (
            <>
              {race && <RaceLine y={y(race.distance)} right={f.right} width={f.width} distance={race.distance} />}
              {segments.map((seg, k) => (
                <polyline
                  key={k}
                  points={seg.points}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  className={seg.future ? "stroke-faint" : "stroke-ink"}
                />
              ))}
              {summaries.map((s, i) => {
                if (s.longestRun <= 0) return null;
                const X = f.cx(i);
                const Y = y(s.longestRun);
                const level = s.longestRunCheck?.level;
                if (raceWeeks[i]) {
                  return <rect key={i} x={X - 4} y={Y - 4} width={8} height={8} transform={`rotate(45 ${X} ${Y})`} className="fill-race" />;
                }
                return (
                  <g key={i}>
                    {(level === "warning" || level === "alert") && (
                      <Triangle x={X} y={Y - 4} className={level === "alert" ? "fill-alert" : "fill-warning"} />
                    )}
                    {states[i] === "now" && <circle cx={X} cy={Y} r={3.5} className="fill-ink" />}
                  </g>
                );
              })}
              {shown && shown.longestRun > 0 && (
                <ChartText
                  x={Math.min(Math.max(f.cx(labelled), 20), f.right - 14)}
                  y={y(shown.longestRun) - (shownFlagged ? 11 : 6)}
                  weight={600}
                  className="fill-ink"
                >
                  {formatDistance(shown.longestRun)}
                </ChartText>
              )}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
};

export default LongRunChart;
