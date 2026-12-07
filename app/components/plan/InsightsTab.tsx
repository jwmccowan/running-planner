"use client";

import { useState } from "react";
import { config } from "@/lib/config";
import { bigStepText, biggerThanPlanned, formatPercentOf, type BigStep } from "@/lib/big-steps";
import { formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { acuteLevel, acuteLevelWords, easyLevel } from "@/lib/levels";
import { isRun, type RunType, type WeekSummary } from "@/lib/types";
import { Headline, isBigStep, weekState, type WeekState } from "./LoadChart";
import { usePlan, type PlanContextValue } from "./plan-context";
import { StepMark } from "./bits";
import { listWeeks, plural } from "./text";
import WeekChart, { ChartText, Triangle, type Frame } from "./WeekChart";
import { WeekSheet } from "./WeekSheet";

type ChartProps = {
  focus: number | null;
  onHover: (i: number | null) => void;
};

type Head = { label: string; figure: string; rest?: string };

// A chart card: its name, the answer above it, a key, then the chart
function ChartCard({
  id,
  title,
  head,
  keyItems,
  children,
}: {
  id: string;
  title?: string;
  head: Head;
  keyItems?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} data-insight={id} className="border-t border-line px-4 md:px-6 py-4" style={{ scrollMarginTop: "calc(var(--plan-header) + 8px)" }}>
      {title && <h3 className="text-sm font-semibold text-ink-soft">{title}</h3>}
      <div className="mt-0.5">
        <Headline {...head} />
      </div>
      {keyItems && <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">{keyItems}</ul>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Swatch({ className, children, shape = "square" }: { className: string; children: React.ReactNode; shape?: "square" | "dot" | "ring" | "line" | "dash" }) {
  const mark =
    shape === "line" ? (
      <span className={`inline-block w-3.5 border-t-2 ${className}`} />
    ) : shape === "dash" ? (
      <span className={`inline-block w-3.5 border-t-2 border-dashed ${className}`} />
    ) : shape === "ring" ? (
      <span className={`inline-block size-2.5 rounded-full border-[1.5px] bg-paper ${className}`} />
    ) : (
      <span className={`inline-block size-2.5 ${shape === "dot" ? "rounded-full" : "rounded-sm"} ${className}`} />
    );
  return (
    <li className="flex items-center gap-1.5">
      {mark}
      {children}
    </li>
  );
}

function useStates(plan: PlanContextValue): WeekState[] {
  return plan.summaries.map((s, i) => weekState(s, i, plan.today, plan.currentWeek));
}

function weekTitle(summary: WeekSummary, i: number): string {
  return `Week ${i + 1}, ${formatWeekRange(summary.startDate, summary.endDate)}`;
}

// ---------- What you've run ----------

function ranHead(summaries: WeekSummary[], currentWeek: number | null): Head {
  const logged = summaries.filter((s) => s.loggedRuns > 0);
  if (logged.length === 0) {
    const total = summaries.reduce((sum, s) => sum + s.acuteDistance, 0);
    return { label: "Planned", figure: formatDistance(Math.round(total)), rest: `over ${plural(summaries.length, "week")} · nothing marked done yet` };
  }
  const ran = logged.reduce((sum, s) => sum + s.ranDistance, 0);
  const planned = logged.reduce((sum, s) => sum + s.plannedDistance, 0);
  const bigger = summaries
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => biggerThanPlanned(s))
    .sort((a, b) => b.s.acuteDistance / (b.s.chronicDistance ?? 1) - b.s.acuteDistance / (b.s.plannedChronicDistance ?? 1) - (a.s.acuteDistance / (a.s.chronicDistance ?? 1) - a.s.acuteDistance / (a.s.plannedChronicDistance ?? 1)));
  return {
    label: "Ran",
    figure: formatDistance(ran),
    rest:
      `of ${formatDistance(planned)} planned${currentWeek !== null ? " so far" : ""}` +
      (bigger.length > 0
        ? ` · lighter weeks made ${plural(bigger.length, "later week")} bigger steps, most in week ${bigger[0].i + 1}`
        : ""),
  };
}

function RanChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, currentWeek, openWeek } = plan;
  const states = useStates(plan);
  const max = Math.max(1, ...summaries.map((s) => Math.max(s.acuteDistance, s.plannedDistance))) * 1.04;
  return (
    <ChartCard
      id="ran"
      head={ranHead(summaries, currentWeek)}
      keyItems={
        <>
          <Swatch className="bg-done">ran</Swatch>
          <Swatch className="bg-ghost">planned, where you ran less</Swatch>
          <Swatch className="bg-future">still to run</Swatch>
        </>
      }
    >
      <WeekChart
        weeks={summaries.length}
        height={104}
        focus={focus}
        currentWeek={currentWeek}
        label="What you've run, by week"
        weekLabel={(i) =>
          `${weekTitle(summaries[i], i)}: ${
            summaries[i].loggedRuns > 0
              ? `ran ${formatDistance(summaries[i].ranDistance)} of ${formatDistance(summaries[i].plannedDistance)} planned`
              : `${formatDistance(summaries[i].acuteDistance)} planned`
          }. Open week`
        }
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (Math.min(km, max) / max) * f.plotHeight;
          const rx = Math.min(3, f.barWidth / 3);
          return summaries.map((s, i) => {
            const bx = f.cx(i) - f.barWidth / 2;
            const state = states[i];
            const ghost = state !== "future" && s.plannedDistance - s.acuteDistance > 0.5;
            return (
              <g key={i}>
                {ghost && <rect x={bx} y={y(s.plannedDistance)} width={f.barWidth} height={f.bottom - y(s.plannedDistance)} rx={rx} className="fill-ghost" />}
                <rect
                  x={bx}
                  y={y(s.acuteDistance)}
                  width={f.barWidth}
                  height={Math.max(s.acuteDistance > 0 ? 1 : 0, f.bottom - y(s.acuteDistance))}
                  rx={rx}
                  className={state === "now" ? "fill-volt" : state === "past" ? "fill-done" : "fill-future"}
                />
              </g>
            );
          });
        }}
      </WeekChart>
    </ChartCard>
  );
}

// ---------- Blocks ----------

function BlocksChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, blocks, currentWeek, openWeek } = plan;
  const states = useStates(plan);
  const spans = blocks.map((b) => {
    const start = summaries.findIndex((s) => s.startDate === b.startDate);
    return { ...b, start, end: start + b.weekCount - 1, average: b.distance / b.weekCount };
  });
  const lighter = spans.filter((b, i) => i > 0 && b.average < spans[i - 1].average);
  const head: Head =
    spans.length < 2
      ? {
          label: "One block",
          figure: formatDistance(Math.round(spans[0]?.average ?? 0)),
          rest: "a week on average · add block bars in the plan to compare blocks",
        }
      : {
          label: "Average week",
          figure: `${formatNumber(Math.round(spans[0].average))} → ${formatDistance(Math.round(spans[spans.length - 1].average))}`,
          rest: `block 1 to block ${spans.length} · ${
            lighter.length === 0
              ? "each block bigger than the last"
              : `${lighter.length === 1 ? "block" : "blocks"} ${lighter.map((b) => b.number).join(" and ")} lighter than the one before`
          }`,
        };
  const max = Math.max(1, ...spans.map((b) => b.average)) * 1.04;
  return (
    <ChartCard id="blocks" title="Blocks" head={head}>
      <WeekChart
        weeks={summaries.length}
        height={92}
        top={18}
        focus={focus}
        currentWeek={currentWeek}
        label="Average week in each block"
        weekLabel={(i) => {
          const b = spans.find((sp) => i >= sp.start && i <= sp.end);
          return `${weekTitle(summaries[i], i)}, block ${b?.number}: ${formatDistance(Math.round(b?.average ?? 0))} a week on average. Open week`;
        }}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (km: number) => f.top + f.plotHeight - (km / max) * f.plotHeight;
          return spans.map((b) => {
            const x0 = f.x(b.start) + 3;
            const x1 = f.x(b.end + 1) - 3;
            const blockStates = states.slice(b.start, b.end + 1);
            const past = blockStates.every((st) => st === "past");
            const now = blockStates.includes("now");
            const focused = focus !== null && focus >= b.start && focus <= b.end;
            return (
              <g key={b.startDate}>
                <rect x={x0} y={y(b.average)} width={Math.max(1, x1 - x0)} height={f.bottom - y(b.average)} rx={3} className={past ? "fill-done" : now ? "fill-faint" : "fill-future"} />
                <ChartText x={(x0 + x1) / 2} y={y(b.average) - 5} weight={focused ? 700 : 600} className="fill-ink">
                  {`${Math.round(b.average)}${b.number === 1 ? " km" : ""}`}
                </ChartText>
                {x1 - x0 > 26 && (
                  <text x={(x0 + x1) / 2} y={f.bottom - 6} fontSize={10.5} textAnchor="middle" className={past || now ? "fill-paper" : "fill-ink-soft"}>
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
}

// ---------- Big steps ----------

function BigStepsList({ focus }: { focus: number | null }) {
  const { steps, openWeek } = usePlan();
  const weeks = [...new Set(steps.map((s) => s.week))];
  const much = steps.filter((s) => s.level === "alert").length;
  const head: Head =
    steps.length === 0
      ? {
          label: "Big steps",
          figure: "None",
          rest: `every week within your range and every long run within ${config.longRunWarningPercent}% of your last ${config.longRunLookbackWeeks} weeks`,
        }
      : { label: "Big steps", figure: String(steps.length), rest: `in ${listWeeks(weeks)}${much ? ` · ${much} of them much bigger` : ""}` };
  return (
    <ChartCard id="big-steps" head={head}>
      {steps.length === 0 ? (
        <p className="text-sm text-muted">
          These are rules of thumb. When a week or long run goes past one, it shows here with the distance that would fit.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {steps.map((step: BigStep) => {
            const text = bigStepText(step);
            return (
              <li key={`${step.kind}${step.week}`}>
                <button
                  type="button"
                  data-big-step={step.kind}
                  aria-pressed={focus === step.week - 1}
                  onClick={() => openWeek(step.week - 1)}
                  className={`grid w-full grid-cols-[1rem_minmax(0,1fr)] gap-1.5 rounded-lg border px-3 py-2 text-left text-[13px] leading-snug hover:border-ink ${
                    focus === step.week - 1 ? "border-ink" : "border-line"
                  }`}
                >
                  <StepMark level={step.level} />
                  <span>
                    <span className="font-semibold">{text.title}.</span> {text.detail}{" "}
                    <span className="text-ink-soft">{text.fit}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}

// ---------- Against the last four ----------

function againstHead(summaries: WeekSummary[], states: WeekState[], currentWeek: number | null): Head {
  const compared = summaries.map((s, i) => ({ s, i })).filter(({ s }) => s.chronicDistance);
  if (compared.length === 0) return { label: "No earlier weeks", figure: "—", rest: "add prior weeks to compare" };
  const above = compared.filter(({ s }) => isBigStep(s));
  const below = compared.filter(({ s }) => acuteLevel(s) === "below");
  if (currentWeek !== null && summaries[currentWeek].chronicDistance) {
    const now = summaries[currentWeek];
    const ahead = above.filter(({ i }) => states[i] === "future");
    return {
      label: "This week",
      figure: formatPercentOf((now.acuteDistance / now.chronicDistance!) * 100),
      rest: `of your ${now.chronicWeeks}-week average, ${acuteLevelWords(now)} · ${
        ahead.length ? `big steps ahead in ${listWeeks(ahead.map(({ i }) => i + 1))}` : "no big steps ahead"
      }`,
    };
  }
  return {
    label: "Inside your range",
    figure: `${compared.length - above.length - below.length} of ${compared.length} weeks`,
    rest:
      (above.length ? `above it in ${listWeeks(above.map(({ i }) => i + 1))}` : "never above it") +
      (below.length ? ` · below it in ${plural(below.length, "week")}, usually down weeks` : ""),
  };
}

function AgainstChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, currentWeek, openWeek } = plan;
  const states = useStates(plan);
  const ratio = (s: WeekSummary) => (s.chronicDistance ? s.acuteDistance / s.chronicDistance : null);
  const plannedRatio = (s: WeekSummary) => (s.plannedChronicDistance ? s.acuteDistance / s.plannedChronicDistance : null);
  const lighter = (s: WeekSummary) => {
    const a = ratio(s);
    const p = plannedRatio(s);
    return a !== null && p !== null && a - p >= 0.05;
  };
  const showKey = summaries.some(lighter);
  const ratios = summaries.map(ratio).filter((r): r is number => r !== null);
  return (
    <ChartCard
      id="against"
      title="Against the last four"
      head={againstHead(summaries, states, currentWeek)}
      keyItems={
        showKey ? (
          <>
            <Swatch className="bg-done" shape="dot">as run</Swatch>
            <Swatch className="border-faint" shape="ring">as planned, where earlier weeks were lighter</Swatch>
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
        weekLabel={(i) => {
          const s = summaries[i];
          const r = ratio(s);
          return `${weekTitle(s, i)}: ${r === null ? "no earlier weeks" : `${formatPercentOf(r * 100)} of its ${s.chronicWeeks}-week average, ${acuteLevelWords(s)}`}. Open week`;
        }}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f: Frame) => {
          if (ratios.length === 0) {
            return (
              <ChartText x={f.right / 2} y={f.height / 2}>
                Add prior weeks to compare
              </ChartText>
            );
          }
          const lo = 0.5;
          const hi = Math.max(1.5, ...ratios) + 0.06;
          const y = (v: number) => f.top + f.plotHeight - ((Math.max(v, 0.53) - lo) / (hi - lo)) * f.plotHeight;
          return (
            <>
              <rect x={0} y={y(config.acuteRangeHigh)} width={f.right + 4} height={y(config.acuteRangeLow) - y(config.acuteRangeHigh)} className="fill-band" />
              <line x1={0} x2={f.right + 4} y1={y(1)} y2={y(1)} className="stroke-line-strong" />
              {summaries.map((s, i) => {
                const r = ratio(s);
                if (r === null) return null;
                const level = acuteLevel(s);
                const state = states[i];
                const X = f.cx(i);
                const Y = y(r);
                const color =
                  level === "alert"
                    ? state === "future" ? "alert-pale" : "alert"
                    : level === "warning"
                      ? state === "future" ? "warning-pale" : "warning"
                      : state === "now"
                        ? "ink"
                        : state === "past"
                          ? "done"
                          : "faint";
                const p = plannedRatio(s);
                return (
                  <g key={i}>
                    {lighter(s) && p !== null && (
                      <>
                        <line x1={X} x2={X} y1={y(p)} y2={Y} className="stroke-faint" strokeDasharray="2 2" />
                        <circle cx={X} cy={y(p)} r={3} className="fill-paper stroke-faint" strokeWidth={1.4} />
                      </>
                    )}
                    <line x1={X} x2={X} y1={y(1)} y2={Y} strokeWidth={2} style={{ stroke: `var(--color-${color})` }} />
                    {level === "below" ? (
                      <circle cx={X} cy={Y} r={3.5} className="fill-paper" strokeWidth={1.6} style={{ stroke: `var(--color-${color})` }} />
                    ) : (
                      <circle cx={X} cy={Y} r={3.5} style={{ fill: `var(--color-${color})` }} />
                    )}
                    {(level === "warning" || level === "alert") && (
                      <Triangle x={X} y={Y - 6} className={level === "alert" ? "fill-alert" : "fill-warning"} />
                    )}
                  </g>
                );
              })}
              <ChartText x={f.width - 2} y={y(config.acuteRangeHigh) + 4} anchor="end">{`${Math.round(config.acuteRangeHigh * 100)}%`}</ChartText>
              <ChartText x={f.width - 2} y={y(1) + 4} anchor="end">100%</ChartText>
              <ChartText x={f.width - 2} y={y(config.acuteRangeLow) + 4} anchor="end">{`${Math.round(config.acuteRangeLow * 100)}%`}</ChartText>
              {focus !== null && ratio(summaries[focus]) !== null && (
                <ChartText
                  x={Math.min(Math.max(f.cx(focus), 18), f.right - 18)}
                  y={y(ratio(summaries[focus])!) + (ratio(summaries[focus])! >= 1 ? -(isBigStep(summaries[focus]) ? 13 : 8) : 16)}
                  weight={600}
                  className="fill-ink"
                >
                  {formatPercentOf(ratio(summaries[focus])! * 100)}
                </ChartText>
              )}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
}

// ---------- Long run ----------

function isRaceWeek(plan: PlanContextValue, s: WeekSummary): boolean {
  const runs = plan.byWeek.get(s.startDate) ?? [];
  return runs.some((a) => a.type === "run" && a.runType === "race" && a.status !== "missed" && a.distance >= s.longestRun);
}

function LongRunChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, currentWeek, openWeek, edits } = plan;
  const states = useStates(plan);
  const races = edits.activities.filter(isRun).filter((a) => a.runType === "race" && a.status !== "missed");
  const race = races.length > 0 ? races.reduce((a, b) => (b.distance > a.distance ? b : a)) : null;
  const training = summaries.map((s, i) => ({ s, i })).filter(({ s }) => !isRaceWeek(plan, s) && s.longestRun > 0);
  const peak = training.reduce((best, w) => (w.s.longestRun > best.s.longestRun ? w : best), training[0] ?? { s: summaries[0], i: 0 });
  const flagged = summaries.flatMap((s, i) => (s.longestRunCheck && s.longestRunCheck.level !== "ok" ? [i + 1] : []));
  const flags = flagged.length ? ` · big steps in ${listWeeks(flagged)}` : " · no big steps";
  const head: Head =
    currentWeek !== null
      ? { label: "This week", figure: formatDistance(summaries[currentWeek].longestRun), rest: `builds to ${formatDistance(peak.s.longestRun)} by week ${peak.i + 1}${flags}` }
      : {
          label: "Longest",
          figure: formatDistance(peak?.s.longestRun ?? 0),
          rest: `week ${peak.i + 1}${race ? ` · then the ${formatDistance(race.distance)} race` : ""}${flags}`,
        };
  const values = summaries.map((s) => s.longestRun).filter((v) => v > 0);
  const max = Math.max(1, ...values, race?.distance ?? 0) * 1.06;
  const min = values.length ? Math.min(...values) * 0.7 : 0;
  return (
    <ChartCard
      id="long-run"
      title="Long run"
      head={head}
      keyItems={
        race ? (
          <>
            <Swatch className="border-ink" shape="line">longest run each week</Swatch>
            <Swatch className="bg-race rotate-45 !rounded-none">race</Swatch>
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
        weekLabel={(i) => {
          const s = summaries[i];
          const c = s.longestRunCheck;
          return `${weekTitle(s, i)}: longest run ${formatDistance(s.longestRun)}${c ? `, ${Math.round(c.increasePercent)}% on your last ${config.longRunLookbackWeeks} weeks` : ""}. Open week`;
        }}
        onHover={onHover}
        onSelect={openWeek}
      >
        {(f) => {
          const y = (v: number) => f.top + f.plotHeight - ((v - min) / Math.max(1, max - min)) * f.plotHeight;
          // Weeks without runs break the line; what's still to come is grey
          const segments: { points: string[]; future: boolean }[] = [];
          summaries.forEach((s, i) => {
            if (s.longestRun <= 0) {
              segments.push({ points: [], future: false });
              return;
            }
            const future = states[i] === "future";
            const point = `${f.cx(i)},${y(s.longestRun)}`;
            const last = segments[segments.length - 1];
            if (!last || last.points.length === 0 || last.future !== future) {
              const joined = last && last.points.length > 0 ? [last.points[last.points.length - 1], point] : [point];
              segments.push({ points: joined, future });
            } else {
              last.points.push(point);
            }
          });
          return (
            <>
              {race && (
                <>
                  <line x1={0} x2={f.right + 4} y1={y(race.distance)} y2={y(race.distance)} className="stroke-race" strokeDasharray="4 3" opacity={0.8} />
                  <ChartText x={f.width - 2} y={y(race.distance) + 4} anchor="end" weight={600} className="fill-ink">
                    {formatNumber(race.distance)}
                  </ChartText>
                  <ChartText x={f.width - 2} y={y(race.distance) + 17} anchor="end">
                    race
                  </ChartText>
                </>
              )}
              {segments
                .filter((seg) => seg.points.length > 1)
                .map((seg, k) => (
                  <polyline key={k} points={seg.points.join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" className={seg.future ? "stroke-faint" : "stroke-ink"} />
                ))}
              {summaries.map((s, i) => {
                if (s.longestRun <= 0) return null;
                const X = f.cx(i);
                const Y = y(s.longestRun);
                const level = s.longestRunCheck?.level;
                if (isRaceWeek(plan, s)) {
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
              {(() => {
                const show = focus ?? peak?.i;
                if (show === undefined || show === null || summaries[show].longestRun <= 0) return null;
                const s = summaries[show];
                return (
                  <ChartText x={Math.min(Math.max(f.cx(show), 20), f.right - 14)} y={y(s.longestRun) - (s.longestRunCheck && s.longestRunCheck.level !== "ok" ? 11 : 6)} weight={600} className="fill-ink">
                    {formatDistance(s.longestRun)}
                  </ChartText>
                );
              })()}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
}

// ---------- Easy and intense ----------

function EasyChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, currentWeek, openWeek } = plan;
  const states = useStates(plan);
  const total = summaries.reduce((sum, s) => sum + s.acuteDistance, 0);
  const easy = summaries.reduce((sum, s) => sum + s.easyDistance, 0);
  const under = summaries.flatMap((s, i) => (s.acuteDistance > 0 && Math.round(s.percentEasy * 1000) / 1000 < config.easyTargetPercent ? [i + 1] : []));
  const low = summaries.flatMap((s, i) => (easyLevel(s) === "warning" ? [i + 1] : []));
  const head: Head = {
    label: "Easy across the plan",
    figure: total > 0 ? `${Math.round((easy / total) * 100)}%` : "—",
    rest:
      (under.length ? `under the ${config.easyTargetPercent}% target in ${plural(under.length, "week")}` : `every week at or above the ${config.easyTargetPercent}% target`) +
      (low.length ? `, below ${config.easyWarningPercent}% in ${listWeeks(low)}` : ""),
  };
  return (
    <ChartCard
      id="easy"
      title="Easy and intense"
      head={head}
      keyItems={
        <>
          <Swatch className="bg-easy">easy</Swatch>
          <Swatch className="bg-workout">intense</Swatch>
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
        weekLabel={(i) =>
          `${weekTitle(summaries[i], i)}: ${summaries[i].acuteDistance > 0 ? `${Math.round(summaries[i].percentEasy)}% easy, ${formatDistance(summaries[i].intenseDistance)} intense` : "no running"}. Open week`
        }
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
                    <rect x={bx} y={f.top} width={f.barWidth} height={Math.max(0, e - f.top - gap)} className={future ? "fill-workout-pale" : "fill-workout"} />
                    <rect x={bx} y={e + gap} width={f.barWidth} height={Math.max(0, f.bottom - e - gap)} className={future ? "fill-easy-pale" : "fill-easy"} />
                    {easyLevel(s) === "warning" && <Triangle x={f.cx(i)} y={f.top - 3} className="fill-warning" />}
                  </g>
                );
              })}
              <line x1={0} x2={f.right + 4} y1={target} y2={target} className="stroke-ink" strokeDasharray="3 3" />
              <ChartText x={f.width - 2} y={target + 4} anchor="end" className="fill-ink">{`${config.easyTargetPercent}%`}</ChartText>
              <ChartText x={f.width - 2} y={target + 17} anchor="end">
                target
              </ChartText>
              {focus !== null && summaries[focus].acuteDistance > 0 && (
                <ChartText x={Math.min(Math.max(f.cx(focus), 18), f.right - 18)} y={y(summaries[focus].percentEasy) + 14} weight={700} className="fill-ink">
                  {`${Math.round(summaries[focus].percentEasy)}%`}
                </ChartText>
              )}
            </>
          );
        }}
      </WeekChart>
    </ChartCard>
  );
}

// ---------- Run types ----------

const MIX: { type: RunType; name: string; solid: string; pale: string; swatch: string }[] = [
  { type: "long", name: "Long", solid: "fill-long", pale: "fill-long-pale", swatch: "bg-long" },
  { type: "easy", name: "Easy", solid: "fill-easy", pale: "fill-easy-pale", swatch: "bg-easy" },
  { type: "workout", name: "Workout", solid: "fill-workout", pale: "fill-workout-pale", swatch: "bg-workout" },
  { type: "race", name: "Race", solid: "fill-race", pale: "fill-race-pale", swatch: "bg-race" },
];

function MixChart({ focus, onHover }: ChartProps) {
  const plan = usePlan();
  const { summaries, currentWeek, openWeek } = plan;
  const states = useStates(plan);
  const sum = (t: RunType) => summaries.reduce((acc, s) => acc + s.distanceByType[t], 0);
  const total = MIX.reduce((acc, m) => acc + sum(m.type), 0);
  const pct = (t: RunType) => (total > 0 ? Math.round((sum(t) / total) * 100) : 0);
  const head: Head = {
    label: "Long runs",
    figure: `${pct("long")}%`,
    rest: `of all distance · easy runs ${pct("easy")}%, workouts ${pct("workout")}%${sum("race") > 0 ? `, races ${pct("race")}%` : ""}`,
  };
  const max = Math.max(1, ...summaries.map((s) => s.acuteDistance)) * 1.04;
  return (
    <ChartCard
      id="mix"
      title="Run types"
      head={head}
      keyItems={
        <>
          {MIX.filter((m) => m.type !== "race" || sum("race") > 0).map((m) => (
            <Swatch key={m.type} className={m.swatch}>
              {m.name}
            </Swatch>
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
        weekLabel={(i) =>
          `${weekTitle(summaries[i], i)}: ${MIX.filter((m) => summaries[i].distanceByType[m.type] > 0)
            .map((m) => `${m.name.toLowerCase()} ${formatDistance(summaries[i].distanceByType[m.type])}`)
            .join(", ") || "no running"}. Open week`
        }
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
                  return <rect key={m.type} x={bx} y={base + 1} width={f.barWidth} height={Math.max(1, h - 1)} className={future ? m.pale : m.solid} />;
                })}
              </g>
            );
          })
        }
      </WeekChart>
    </ChartCard>
  );
}

function Group({ children }: { children: React.ReactNode }) {
  return <h2 className="px-4 md:px-6 pt-5 pb-1 text-xs font-semibold tracking-wide text-muted">{children}</h2>;
}

// The Insights tab: every chart but the load chart, each telling one story. Titles name the chart; the answer is
// written above it. Hovering a week marks it in every chart; clicking opens its sheet (beside the charts on a
// laptop, over them on a phone)
export default function InsightsTab() {
  const { summaries, selectedWeek, isDesktop } = usePlan();
  const [hovered, setHovered] = useState<number | null>(null);
  const focus = hovered ?? (isDesktop ? selectedWeek : null);
  const props = { focus, onHover: setHovered };
  if (summaries.length === 0) return null;
  return (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_22rem] lg:grid-cols-[minmax(0,1fr)_24rem] md:items-start">
      <div className="min-w-0 md:border-r border-line pb-6">
        <Group>What you&apos;ve run</Group>
        <RanChart {...props} />
        <BlocksChart {...props} />
        <Group>Big steps</Group>
        <BigStepsList focus={focus} />
        <Group>The build</Group>
        <AgainstChart {...props} />
        <LongRunChart {...props} />
        <Group>The mix</Group>
        <EasyChart {...props} />
        <MixChart {...props} />
      </div>
      <aside
        aria-label="Week"
        data-week-panel
        className="hidden md:block sticky self-start overflow-y-auto p-4 lg:p-5"
        style={{ top: "var(--plan-header)", maxHeight: "calc(100dvh - var(--plan-header))" }}
      >
        {selectedWeek !== null ? (
          <WeekSheet index={selectedWeek} where="insights" />
        ) : (
          <div>
            <p className="font-semibold">Pick a week</p>
            <p className="mt-2 text-sm text-muted">
              Hover a chart to mark a week in all of them, and click it to open the week here.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
