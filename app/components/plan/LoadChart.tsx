"use client";

import { useState } from "react";
import { formatPercentOf } from "@/lib/big-steps";
import { formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { acuteLevel, acuteLevelWords } from "@/lib/levels";
import type { WeekSummary } from "@/lib/types";
import { usePlan } from "./plan-context";
import { listWeeks } from "./text";
import WeekChart, { ChartText, Triangle } from "./WeekChart";

export type WeekState = "past" | "now" | "future";

export function weekState(summary: WeekSummary, index: number, today: string | null, currentWeek: number | null): WeekState {
  if (currentWeek === index) return "now";
  if (today !== null && summary.endDate < today) return "past";
  return "future";
}

export function isBigStep(summary: WeekSummary): boolean {
  const level = acuteLevel(summary);
  return level === "warning" || level === "alert";
}

// The answer above a chart: a label, a big figure and the rest in a line
export function Headline({ label, figure, rest }: { label: string; figure: string; rest?: string }) {
  return (
    <p data-chart-headline className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <span className="text-2xl font-bold tracking-tight tabular-nums">{figure}</span>
      {rest && <span className="text-sm text-ink-soft">{rest}</span>}
    </p>
  );
}

export function loadHeadline(summaries: WeekSummary[], currentWeek: number | null) {
  if (summaries.length === 0) return { label: "No weeks", figure: "—" };
  const peakIndex = summaries.reduce((best, s, i) => (s.acuteDistance > summaries[best].acuteDistance ? i : best), 0);
  const peak = summaries[peakIndex];
  const big = summaries.flatMap((s, i) => (isBigStep(s) ? [i + 1] : []));
  const steps = big.length > 0 ? `big steps in ${listWeeks(big)}` : "no week above your range";
  if (currentWeek !== null) {
    const now = summaries[currentWeek];
    const words = acuteLevelWords(now);
    return {
      label: "This week",
      figure: formatDistance(now.acuteDistance),
      rest: [words, `${formatDistance(now.ranDistance)} run so far`, `peaks at ${formatDistance(peak.acuteDistance)} in week ${peakIndex + 1}`, steps]
        .filter(Boolean)
        .join(" · "),
    };
  }
  return {
    label: "Peak week",
    figure: formatDistance(peak.acuteDistance),
    rest: `week ${peakIndex + 1} · ${steps}`,
  };
}

function weekAria(summary: WeekSummary, i: number): string {
  const words = acuteLevelWords(summary);
  return `Week ${i + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}: ${formatDistance(summary.acuteDistance)}${words ? `, ${words}` : ""}. Open week`;
}

// The plan's one chart (DESIGN.md: the Plan tab has the load chart only): each week's distance on its range.
// What's been run is solid, what's to come pale, this week volt, and a big step amber or red with a ▲
export default function PlanLoadChart({ onSelect }: { onSelect: (index: number) => void }) {
  const { summaries, today, currentWeek, selectedWeek, isDesktop } = usePlan();
  const [hovered, setHovered] = useState<number | null>(null);
  const focus = hovered ?? (isDesktop ? selectedWeek : null);
  const head = loadHeadline(summaries, currentWeek);
  const max = Math.max(1, ...summaries.map((s) => Math.max(s.acuteDistance, s.plannedDistance, s.idealAcuteRange?.[1] ?? 0))) * 1.04;
  const peakIndex = summaries.reduce((best, s, i) => (s.acuteDistance > summaries[best].acuteDistance ? i : best), 0);

  return (
    <figure data-load-chart className="flex flex-col gap-2">
      <figcaption>
        <span className="sr-only">Weekly load. </span>
        <Headline {...head} />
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
        weekLabel={(i) => weekAria(summaries[i], i)}
        onHover={setHovered}
        onSelect={onSelect}
        scrollToWeek={currentWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (Math.min(km, max) / max) * f.plotHeight;
          const rx = Math.min(3, f.barWidth / 3);
          const labelled = new Set(focus !== null ? [focus] : [peakIndex, ...(currentWeek !== null ? [currentWeek] : [])]);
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
                const level = acuteLevel(s);
                const bx = f.cx(i) - f.barWidth / 2;
                const top = y(s.acuteDistance);
                const fill =
                  state === "now"
                    ? "fill-volt"
                    : level === "alert"
                      ? state === "past" ? "fill-alert" : "fill-alert-pale"
                      : level === "warning"
                        ? state === "past" ? "fill-warning" : "fill-warning-pale"
                        : state === "past" ? "fill-done" : "fill-future";
                const ghost = state !== "future" && s.plannedDistance - s.acuteDistance > 0.5;
                return (
                  <g key={s.startDate} data-chart-bar={i + 1} data-level={level ?? undefined}>
                    {ghost && (
                      <rect data-chart-planned x={bx} y={y(s.plannedDistance)} width={f.barWidth} height={f.bottom - y(s.plannedDistance)} rx={rx} className="fill-ghost" />
                    )}
                    <rect x={bx} y={top} width={f.barWidth} height={Math.max(1, f.bottom - top)} rx={rx} className={fill} />
                    {(level === "warning" || level === "alert") && (
                      <Triangle x={f.cx(i)} y={top - 4} size={Math.min(4, f.barWidth / 2)} className={level === "alert" ? "fill-alert" : "fill-warning"} />
                    )}
                    {labelled.has(i) && (
                      <ChartText
                        x={Math.min(Math.max(f.cx(i), 18), f.width - 18)}
                        y={top - (level === "warning" || level === "alert" ? 12 : 5)}
                        weight={600}
                        className="fill-ink"
                      >
                        {formatNumber(s.acuteDistance)} km
                      </ChartText>
                    )}
                  </g>
                );
              })}
              {currentWeek !== null ? (
                <g data-chart-this-week>
                  <rect
                    x={Math.min(Math.max(f.cx(currentWeek), 32), f.width - 32) - 30}
                    y={f.height - 17}
                    width={60}
                    height={16}
                    rx={8}
                    className="fill-volt"
                  />
                  <text
                    x={Math.min(Math.max(f.cx(currentWeek), 32), f.width - 32)}
                    y={f.height - 5}
                    fontSize={11}
                    fontWeight={600}
                    textAnchor="middle"
                    className="fill-on-volt"
                  >
                    This week
                  </text>
                </g>
              ) : null}
              {(currentWeek === null || currentWeek > 2) && (
                <text x={2} y={f.height - 5} fontSize={11} className="fill-muted">
                  Week 1
                </text>
              )}
              {(currentWeek === null || currentWeek < summaries.length - 3) && (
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
}

// The chart's numbers as a table, for screen readers. The wrapper hides it: a table grows to fit its contents,
// so sr-only on the table itself would widen the page
function LoadTable({ summaries }: { summaries: WeekSummary[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Weekly load</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Distance</th>
            <th scope="col">Against the last four</th>
            <th scope="col">Range</th>
            <th scope="col">Planned</th>
            <th scope="col">Ran</th>
          </tr>
        </thead>
        <tbody>
          {summaries.map((s, i) => (
            <tr key={s.startDate}>
              <th scope="row">{`Week ${i + 1} · ${formatWeekRange(s.startDate, s.endDate)}`}</th>
              <td>{formatDistance(s.acuteDistance)}</td>
              <td>
                {s.chronicDistance ? `${formatPercentOf((s.acuteDistance / s.chronicDistance) * 100)}, ${acuteLevelWords(s)}` : "—"}
              </td>
              <td>{s.idealAcuteRange ? `${formatNumber(s.idealAcuteRange[0])}–${formatDistance(s.idealAcuteRange[1])}` : "—"}</td>
              <td>{formatDistance(s.plannedDistance)}</td>
              <td>{s.loggedRuns > 0 ? formatDistance(s.ranDistance) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
