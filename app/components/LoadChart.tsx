"use client";

import { useEffect, useRef, useState } from "react";
import { config } from "@/lib/config";
import { changeOnAverage, changeOnLastWeek, formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { heightPercent, weekLabelStep, type ChartWeek, type LoadChart as LoadChartData } from "@/lib/load-chart";
import { acuteLevel } from "@/lib/levels";
import { formatIncrease, longRunColor } from "./LongRunMarker";
import { acuteColor, acuteLevelText } from "./WeekSummary";

// Narrowest a week's column gets before the chart scrolls sideways (inside itself, never the page):
// wider on phones, so each week is big enough to tap
const MIN_COLUMNS = "min-w-[calc(var(--weeks)*28px)] md:min-w-[calc(var(--weeks)*14px)]";
const PLOT_HEIGHT = "h-28 md:h-36";

function easyDistance(s: ChartWeek["summary"]): number {
  return s.acuteDistance - s.intenseDistance;
}

function isFlagged(week: ChartWeek): boolean {
  const level = week.summary.longestRunCheck?.level;
  return level === "warning" || level === "alert";
}

function weekTitle(week: ChartWeek): string {
  return `Week ${week.number} · ${formatWeekRange(week.summary.startDate, week.summary.endDate)}`;
}

function rangeText(range: [number, number] | null): string {
  return range ? `${formatNumber(range[0])}–${formatNumber(range[1])} km` : "—";
}

// SVG points for the longest run line, in week columns across and km down from the top.
// Weeks without runs (often ones not planned yet) break the line rather than pulling it to 0.
function longestRunLines(weeks: ChartWeek[], max: number): string[] {
  const lines: string[][] = [[]];
  weeks.forEach((w, i) => {
    if (w.summary.longestRun > 0) lines[lines.length - 1].push(`${i + 0.5},${max - Math.min(w.summary.longestRun, max)}`);
    else if (lines[lines.length - 1].length > 0) lines.push([]);
  });
  return lines.filter((l) => l.length > 1).map((l) => l.join(" "));
}

// Bars are grey unless the week is a risk, so the warm colours stand out. The intense share is indigo either way
function barColor(s: ChartWeek["summary"]): string {
  const level = acuteLevel(s);
  if (level === "alert") return "text-alert";
  if (level === "warning") return "text-warning";
  return "text-muted";
}

// "+3% on last week, +25% on 4-week average", or as much of it as there's history for
function acuteChanges(s: ChartWeek["summary"]): string {
  return [
    s.weekOverWeekChange === null ? null : changeOnLastWeek(s.weekOverWeekChange),
    s.acuteVsChronicChange === null ? null : changeOnAverage(s.acuteVsChronicChange, s.chronicWeeks),
  ]
    .filter((c) => c !== null)
    .join(", ");
}

// The numbers for the week being hovered, tapped or focused
function WeekDetails({ week, onShowWeek }: { week: ChartWeek; onShowWeek?: () => void }) {
  const s = week.summary;
  return (
    <div data-chart-details className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
      <span className="font-semibold text-ink">{weekTitle(week)}</span>
      <span className={acuteColor(s)}>
        Acute {formatDistance(s.acuteDistance)}
        {acuteLevelText(s) && ` · ${acuteLevelText(s)}`}
        {acuteChanges(s) && <span className="text-muted"> ({acuteChanges(s)})</span>}
      </span>
      {s.loggedRuns > 0 && (
        <span className="text-ink-soft">
          Ran {formatNumber(s.ranDistance)} of {formatDistance(s.plannedDistance)} planned
        </span>
      )}
      <span className="text-ink-soft">Ideal {rangeText(s.idealAcuteRange)}</span>
      <span className={longRunColor(s.longestRunCheck)}>
        Longest run {formatDistance(s.longestRun)}
        {s.longestRunCheck && ` (${formatIncrease(s.longestRunCheck)})`}
      </span>
      {onShowWeek && (
        <button onClick={onShowWeek} className="link">
          Show week ›
        </button>
      )}
    </div>
  );
}

function Legend({ showThisWeek }: { showThisWeek: boolean }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-2.5 h-3 bg-muted opacity-75" />
        Ran
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-2.5 h-3 border border-muted bg-muted/25" />
        Planned
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-2.5 h-3 bg-intense opacity-75" />
        Intense
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-3 h-3 bg-range border-t border-faint" />
        Ideal range
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-3 h-0.5 bg-ink" />
        Longest run
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block w-2.5 h-3 bg-warning opacity-75" />
        <span className="inline-block w-2.5 h-3 bg-alert opacity-75 -ml-1" />
        Above range / well above
      </li>
      <li className="flex items-center gap-1.5">
        <span className="text-warning font-bold">▲</span>
        <span className="text-alert font-bold -ml-1">▲</span>
        {`Long run up ${config.longRunWarningPercent}% / ${config.longRunAlertPercent}%`}
      </li>
      {showThisWeek && (
        <li className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 bg-volt" />
          This week
        </li>
      )}
    </ul>
  );
}

// The chart's text alternative: the same numbers as a table, for screen readers.
// The wrapper hides it: a table grows to fit its contents, so sr-only on the table itself would widen the page.
function ChartTable({ weeks }: { weeks: ChartWeek[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Weekly load</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Acute distance</th>
            <th scope="col">Load</th>
            <th scope="col">Planned</th>
            <th scope="col">Ran</th>
            <th scope="col">Ideal range</th>
            <th scope="col">Longest run</th>
            <th scope="col">{`Longest run vs previous ${config.longRunLookbackWeeks} weeks`}</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.summary.startDate}>
              <th scope="row">{weekTitle(w)}</th>
              <td>{formatDistance(w.summary.acuteDistance)}</td>
              <td>{acuteLevelText(w.summary) ?? (w.summary.idealAcuteRange ? "in range" : "—")}</td>
              <td>{formatDistance(w.summary.plannedDistance)}</td>
              <td>{w.summary.loggedRuns > 0 ? formatDistance(w.summary.ranDistance) : "—"}</td>
              <td>{rangeText(w.summary.idealAcuteRange)}</td>
              <td>{formatDistance(w.summary.longestRun)}</td>
              <td>{w.summary.longestRunCheck ? formatIncrease(w.summary.longestRunCheck) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// One column per week: acute distance as a bar over the ideal range (what was run solid, the rest of the plan
// light, and the whole plan outlined, with the intense share in indigo on top), the longest run as a line,
// and block bars as separators. This week has a volt mark under its column. Hover (or tap on a phone) shows a week's numbers; clicking shows the week.
export default function LoadChart({
  chart,
  currentWeek,
  onShowWeek,
}: {
  chart: LoadChartData;
  currentWeek: string | null; // the week today is in, while the plan is under way
  onShowWeek: (startDate: string) => void;
}) {
  const { weeks, max, ticks } = chart;
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const columns = useRef<(HTMLButtonElement | null)[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const currentIndex = weeks.findIndex((w) => w.summary.startDate === currentWeek);

  // A chart that scrolls opens with this week in the middle, so the weeks around it are in view
  useEffect(() => {
    const container = scroller.current;
    const column = columns.current[currentIndex];
    if (!container || !column || container.scrollWidth <= container.clientWidth) return;
    const left = column.getBoundingClientRect().left - container.getBoundingClientRect().left + container.scrollLeft;
    container.scrollLeft = left - (container.clientWidth - column.offsetWidth) / 2;
  }, [currentIndex]);
  // How the current click started: a tap only selects a week, so its numbers can be read first
  const pointerType = useRef("");

  const active = hovered ?? selected;
  const activeWeek = active !== null ? weeks[active] : undefined;
  const labelStep = weekLabelStep(weeks.length);
  const y = (km: number) => heightPercent(km, max);
  const lines = longestRunLines(weeks, max);

  function handleClick(i: number) {
    const tapped = pointerType.current === "touch";
    pointerType.current = "";
    if (tapped && selected !== i) {
      setSelected(i);
      return;
    }
    onShowWeek(weeks[i].summary.startDate);
  }

  // The keyboard takes over from wherever the mouse was resting
  function handleKeyboardFocus(i: number) {
    setSelected(i);
    setHovered(null);
  }

  // Arrow keys move between weeks, so the chart is one tab stop
  function handleKeyDown(e: React.KeyboardEvent, i: number) {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: weeks.length - 1 }[e.key];
    if (next === undefined || next < 0 || next >= weeks.length) return;
    e.preventDefault();
    columns.current[next]?.focus();
  }

  if (weeks.length === 0) return null;

  return (
    <figure data-load-chart className="md:mb-6">
      <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mb-2">
        <span className="text-sm font-semibold text-ink">Weekly load (km)</span>
        <Legend showThisWeek={currentIndex >= 0} />
      </figcaption>

      <div className="flex">
        <div className={`relative w-8 shrink-0 ${PLOT_HEIGHT}`} aria-hidden>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-1.5 translate-y-1/2 text-[10px] leading-none text-faint"
              style={{ bottom: `${y(t)}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        <div ref={scroller} data-chart-scroller className="flex-1 min-w-0 overflow-x-auto">
          <div className={MIN_COLUMNS} style={{ "--weeks": weeks.length } as React.CSSProperties}>
            <div className={`relative ${PLOT_HEIGHT}`} onPointerLeave={() => setHovered(null)}>
              {ticks.map((t) => (
                <div
                  key={t}
                  className={`absolute inset-x-0 border-t ${t === 0 ? "border-line-strong" : "border-surface"}`}
                  style={{ bottom: `${y(t)}%` }}
                  aria-hidden
                />
              ))}

              <div className="absolute inset-0 flex">
                {weeks.map((w, i) => {
                  const s = w.summary;
                  return (
                    <button
                      key={s.startDate}
                      ref={(el) => {
                        columns.current[i] = el;
                      }}
                      data-chart-week={s.startDate}
                      aria-label={`${weekTitle(w)}: show week`}
                      tabIndex={i === (selected ?? 0) ? 0 : -1}
                      onPointerDown={(e) => (pointerType.current = e.pointerType)}
                      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(i)}
                      onFocus={(e) => e.currentTarget.matches(":focus-visible") && handleKeyboardFocus(i)}
                      onKeyDown={(e) => handleKeyDown(e, i)}
                      onClick={() => handleClick(i)}
                      className="relative flex-1 h-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                    >
                      {i === currentIndex && <span className="absolute inset-0 bg-volt/10" />}
                      {i === currentIndex && <span data-chart-this-week className="absolute inset-x-0 -bottom-1 h-1 bg-volt" />}
                      {active === i && <span className="absolute inset-0 bg-ink/5" />}
                      {s.idealAcuteRange && (
                        <span
                          className="absolute inset-x-0 bg-range border-t border-faint"
                          style={{
                            bottom: `${y(s.idealAcuteRange[0])}%`,
                            height: `${y(s.idealAcuteRange[1]) - y(s.idealAcuteRange[0])}%`,
                          }}
                        />
                      )}
                      {/* What was run, solid; still to run, light; the plan as an outline */}
                      <span className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-3/5 max-w-12 ${barColor(s)}`}>
                        <span
                          data-chart-ran
                          className="absolute inset-x-0 bottom-0 bg-current opacity-75"
                          style={{ height: `${y(Math.min(s.ranDistance, easyDistance(s)))}%` }}
                        />
                        <span
                          className="absolute inset-x-0 bg-current opacity-25"
                          style={{
                            bottom: `${y(Math.min(s.ranDistance, easyDistance(s)))}%`,
                            height: `${Math.max(0, y(easyDistance(s)) - y(s.ranDistance))}%`,
                          }}
                        />
                        {/* Intense distance sits on top of the bar: run first, the rest still to run */}
                        {s.intenseDistance > 0 && (
                          <>
                            <span
                              data-chart-intense
                              className="absolute inset-x-0 bg-intense opacity-75"
                              style={{
                                bottom: `${y(easyDistance(s))}%`,
                                height: `${Math.max(0, y(Math.min(s.ranDistance, s.acuteDistance)) - y(easyDistance(s)))}%`,
                              }}
                            />
                            <span
                              className="absolute inset-x-0 bg-intense opacity-25"
                              style={{
                                bottom: `${y(Math.max(easyDistance(s), s.ranDistance))}%`,
                                height: `${Math.max(0, y(s.acuteDistance) - y(Math.max(easyDistance(s), s.ranDistance)))}%`,
                              }}
                            />
                          </>
                        )}
                        {s.plannedDistance > 0 && (
                          <span
                            data-chart-planned
                            className="absolute inset-x-0 bottom-0 border border-current"
                            style={{ height: `${y(s.plannedDistance)}%` }}
                          />
                        )}
                      </span>
                      {w.blockStart && (
                        <span data-chart-block className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 bg-line-strong" />
                      )}
                    </button>
                  );
                })}
              </div>

              <svg
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible text-ink"
                viewBox={`0 0 ${weeks.length} ${max}`}
                preserveAspectRatio="none"
                aria-hidden
              >
                {lines.map((points) => (
                  <polyline
                    key={points}
                    points={points}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>

              <div className="absolute inset-0 flex pointer-events-none" aria-hidden>
                {weeks.map((w) => (
                  <div key={w.summary.startDate} className="relative flex-1">
                    {w.summary.longestRun > 0 && (
                      <span
                        className="absolute left-1/2 -translate-x-1/2 translate-y-1/2"
                        style={{ bottom: `${y(w.summary.longestRun)}%` }}
                      >
                        {isFlagged(w) ? (
                          <span
                            data-chart-long-run={w.summary.longestRunCheck?.level}
                            className={`block text-xs leading-none font-bold [text-shadow:0_0_2px_var(--color-paper)] ${longRunColor(w.summary.longestRunCheck)}`}
                          >
                            ▲
                          </span>
                        ) : (
                          <span className="block w-1.5 h-1.5 rounded-full bg-ink" />
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex h-4 mt-0.5" aria-hidden>
              {weeks.map((w, i) => (
                <span key={w.summary.startDate} className="flex-1 flex justify-center text-[10px] leading-4">
                  {i === currentIndex ? (
                    <span className="px-1 rounded-sm bg-volt text-on-volt font-semibold">{w.number}</span>
                  ) : (
                    <span className={active === i ? "text-ink font-semibold" : "text-faint"}>
                      {i % labelStep === 0 || active === i ? w.number : ""}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-1 ml-8 min-h-9 md:min-h-5 text-xs">
        {activeWeek ? (
          <WeekDetails
            week={activeWeek}
            onShowWeek={active === selected ? () => onShowWeek(activeWeek.summary.startDate) : undefined}
          />
        ) : (
          <p className="text-faint">Hover or tap a week for its numbers, and click it to go to the week.</p>
        )}
      </div>

      <ChartTable weeks={weeks} />
    </figure>
  );
}
