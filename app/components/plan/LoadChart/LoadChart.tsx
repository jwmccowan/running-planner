"use client";

import { useState } from "react";
import { loadAnswer, peakWeek } from "@/lib/insights";
import { acuteLevel } from "@/lib/levels";
import { weekState } from "@/lib/week-state";
import ChartHeadline from "../ChartHeadline";
import { usePlan } from "../plan-context";
import WeekChart from "../WeekChart";
import LoadBar from "./LoadBar";
import LoadTable from "./LoadTable";
import { loadWeekLabel } from "./loadWeekLabel";
import ThisWeekTag from "./ThisWeekTag";

export type LoadChartProps = { onSelect: (index: number) => void };

// The plan's one chart (DESIGN.md: the Plan tab has the load chart only): each week's distance on its range.
// What's been run is solid, what's to come pale, this week volt, and a big step amber or red with a ▲
const LoadChart = ({ onSelect }: LoadChartProps) => {
  const { summaries, today, currentWeek, selectedWeek, isDesktop } = usePlan();
  const [hovered, setHovered] = useState<number | null>(null);
  const focus = hovered ?? (isDesktop ? selectedWeek : null);
  const max =
    Math.max(1, ...summaries.map((s) => Math.max(s.acuteDistance, s.plannedDistance, s.idealAcuteRange?.[1] ?? 0))) * 1.04;
  // The weeks whose distance is written on the chart: the hovered or open one, else the peak and this week
  const labelled = new Set(focus !== null ? [focus] : [peakWeek(summaries), ...(currentWeek !== null ? [currentWeek] : [])]);
  // The first and last week's numbers, unless the This week tag would cover them
  const showFirst = currentWeek === null || currentWeek > 2;
  const showLast = currentWeek === null || currentWeek < summaries.length - 3;

  return (
    <figure data-load-chart className="flex flex-col gap-2">
      <figcaption>
        <span className="sr-only">Weekly load. </span>
        <ChartHeadline {...loadAnswer(summaries, currentWeek)} />
      </figcaption>
      <WeekChart
        weeks={summaries.length}
        height={isDesktop === false ? 128 : 150}
        top={20}
        bottom={22}
        labelRoom={4}
        minColumn={isDesktop === false ? 28 : 12}
        focus={focus}
        currentWeek={null}
        label="Weekly load: tap a week to open it"
        weekLabel={(i) => loadWeekLabel(summaries[i], i)}
        onHover={setHovered}
        onSelect={onSelect}
        scrollToWeek={currentWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (Math.min(km, max) / max) * f.plotHeight;
          return (
            <>
              {summaries.map((s, i) =>
                s.idealAcuteRange ? (
                  <rect
                    key={`band${i}`}
                    x={f.x(i)}
                    y={y(s.idealAcuteRange[1])}
                    width={f.columnWidth + 0.6}
                    height={Math.max(0, y(s.idealAcuteRange[0]) - y(s.idealAcuteRange[1]))}
                    className="fill-band"
                  />
                ) : null
              )}
              {summaries.map((s, i) => {
                const state = weekState(s, i, today, currentWeek);
                const ranLess = state !== "future" && s.plannedDistance - s.acuteDistance > 0.5;
                return (
                  <LoadBar
                    key={s.startDate}
                    week={i + 1}
                    level={acuteLevel(s)}
                    state={state}
                    x={f.cx(i)}
                    width={f.barWidth}
                    y={y(s.acuteDistance)}
                    bottom={f.bottom}
                    plannedY={ranLess ? y(s.plannedDistance) : null}
                    label={labelled.has(i) ? { distance: s.acuteDistance, chartWidth: f.width } : null}
                  />
                );
              })}
              {currentWeek !== null && <ThisWeekTag x={f.cx(currentWeek)} width={f.width} height={f.height} />}
              {showFirst && (
                <text x={2} y={f.height - 5} fontSize={11} className="fill-muted">
                  Week 1
                </text>
              )}
              {showLast && (
                <text x={f.right - 2} y={f.height - 5} fontSize={11} textAnchor="end" className="fill-muted">
                  {summaries.length}
                </text>
              )}
            </>
          );
        }}
      </WeekChart>
      <LoadTable summaries={summaries} />
    </figure>
  );
};

export default LoadChart;
