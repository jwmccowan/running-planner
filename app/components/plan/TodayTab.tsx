"use client";

import { countedDistances } from "@/lib/actuals";
import { missedRunEffectText, formatPercentOf } from "@/lib/big-steps";
import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { WEEKDAY_LETTERS, WEEKDAYS, weekDates, parseDate } from "@/lib/dates";
import { formatDay, formatDistance, formatNumber, formatShortDate, formatWeekRange } from "@/lib/format";
import { acuteLevelWords } from "@/lib/levels";
import { planEndDate } from "@/lib/plan-settings";
import { isRun, type Activity, type Run } from "@/lib/types";
import { usePlan } from "./plan-context";
import { RunChip, runName } from "./bits";
import { distanceLabel } from "../DayCell";
import { WeekSheet } from "./WeekSheet";

// "Friday, Dec 4"
function dayTitle(date: string): string {
  return parseDate(date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

function Card({ title, children, name }: { title: string; children: React.ReactNode; name: string }) {
  return (
    <section data-today-card={name} aria-label={title} className="rounded-xl border border-line p-4">
      <h2 className="text-xs font-semibold text-muted mb-2">{title}</h2>
      {children}
    </section>
  );
}

function ActivityLine({ activity }: { activity: Activity }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-ink whitespace-nowrap">{formatDay(activity.date)}</span>
      <RunChip activity={activity} className="max-w-[13rem]" />
    </div>
  );
}

// The next run, linking to its week in the plan, where the calendar (or a phone's week sheet) shows it in context
function NextRun({ activity }: { activity: Run }) {
  const { summaries, tabHref } = usePlan();
  const week = summaries.findIndex((s) => activity.date >= s.startDate && activity.date <= s.endDate);
  return (
    <Link
      href={tabHref("plan", week)}
      data-next-run={activity.id}
      aria-label={`${runName(activity)}, ${distanceLabel(activity)}, ${formatDay(activity.date)}: week ${week + 1} in the plan`}
      title={`Week ${week + 1} in the plan`}
      className="group -mx-2 flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-surface"
    >
      <div className="min-w-0 flex-1">
        <ActivityLine activity={activity} />
      </div>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-muted group-hover:text-ink" />
    </Link>
  );
}

const BUTTON = "min-h-10 rounded-lg border px-4 text-sm font-semibold";

// One activity to log: the run (tapping it opens the log dialog), its notes, and Log…, or once it's logged a ✓
// and Adjust. Log… and Adjust are the same button, so focus comes back to it when the dialog closes.
// On a viewer's plan it's the run and its ✓, with nothing to tap
function LogRow({ activity, primary }: { activity: Activity; primary: boolean }) {
  const { logActivity, canEdit } = usePlan();
  const logged = activity.status !== undefined;
  const name = `${runName(activity)}, ${formatDay(activity.date)}`;
  return (
    <div data-log-row={activity.id} className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <RunChip
          activity={activity}
          onClick={canEdit ? () => logActivity(activity.id) : undefined}
          action={logged ? "Adjust" : "Log"}
          showNotes
        />
      </div>
      <div className={`flex shrink-0 items-center justify-end gap-2 ${canEdit ? "min-w-[4.5rem]" : ""}`}>
        {activity.status === "completed" && <Check size={16} strokeWidth={3} aria-hidden data-logged-tick />}
        {canEdit && (
          <button
            type="button"
            onClick={() => logActivity(activity.id)}
            aria-label={`${name}: ${logged ? "adjust" : "log"}`}
            className={
              logged
                ? "link min-h-10 text-sm font-semibold"
                : `${BUTTON} ${primary ? "border-volt bg-volt text-on-volt hover:bg-volt-strong" : "border-line-strong bg-paper text-ink hover:bg-surface"}`
            }
          >
            {logged ? "Adjust" : "Log…"}
          </button>
        )}
      </div>
    </div>
  );
}

// This week at a glance on a phone: what's been run, against the last four, and the seven days
function ThisWeekCard({ index }: { index: number }) {
  const { summaries, byWeek, today, effects, openWeek } = usePlan();
  const s = summaries[index];
  const activities = byWeek.get(s.startDate) ?? [];
  const ran = s.plannedDistance > 0 ? (s.ranDistance / s.plannedDistance) * 100 : 0;
  const rest = s.plannedDistance > 0 ? (Math.max(0, s.acuteDistance - s.ranDistance) / s.plannedDistance) * 100 : 0;
  const effect = effects.find((e) => e.week === index + 1);
  return (
    <Card title={`This week · ${formatWeekRange(s.startDate, s.endDate)}`} name="this-week">
      <p className="flex items-baseline gap-2">
        <span className="text-xl font-bold tabular-nums">{formatDistance(s.ranDistance)}</span>
        <span className="text-sm text-muted">ran of {formatDistance(s.plannedDistance)} planned</span>
      </p>
      <div aria-hidden className="my-2 flex h-2 overflow-hidden rounded-full bg-surface">
        <span className="bg-done" style={{ width: `${ran}%` }} />
        <span className="bg-future" style={{ width: `${rest}%` }} />
      </div>
      {s.chronicDistance ? (
        <p className="text-[13px] text-ink-soft">
          {formatPercentOf((s.acuteDistance / s.chronicDistance) * 100)} of your {s.chronicWeeks}-week average,{" "}
          {acuteLevelWords(s)}
        </p>
      ) : null}
      <ol className="mt-3 grid grid-cols-7 gap-1">
        {weekDates(s.startDate).map((date, i) => {
          const runs = activities.filter(isRun).filter((a) => a.date === date);
          const gym = activities.some((a) => a.date === date && a.type === "gym");
          const run = runs[0];
          const type = run && run.type === "run" ? run.runType : null;
          const label = run
            ? `${WEEKDAYS[i]}: ${runName(run)}, ${formatDistance(countedDistances(run).distance)}${run.status === "completed" ? ", done" : run.status === "missed" ? ", missed" : ""}`
            : `${WEEKDAYS[i]}: ${gym ? "gym" : "rest"}`;
          return (
            <li key={date} className="flex flex-col items-center gap-0.5" aria-label={label}>
              <span className={`text-[11px] ${date === today ? "rounded-full bg-volt px-1.5 font-bold text-on-volt" : "text-muted"}`}>
                {WEEKDAY_LETTERS[i]}
              </span>
              <span
                aria-hidden
                className={`grid h-7 w-full place-items-center rounded-md border text-[11px] tabular-nums ${
                  !run
                    ? gym
                      ? "border-dashed border-faint text-muted"
                      : "border-surface text-faint"
                    : run.status === "missed"
                      ? "border-dashed border-faint text-muted"
                      : run.status === "completed"
                        ? `border-transparent ${SOFT[type!]}`
                        : `border-line bg-paper ${EDGE[type!]}`
                }`}
              >
                {run ? formatNumber(countedDistances(run).distance) : gym ? "gym" : "–"}
              </span>
            </li>
          );
        })}
      </ol>
      {effect && <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-[13px] leading-snug">{missedRunEffectText(effect)}</p>}
      <button onClick={() => openWeek(index)} className="link mt-3 text-sm font-semibold">
        Open week
      </button>
    </Card>
  );
}

const SOFT = { easy: "bg-easy-soft", long: "bg-long-soft", workout: "bg-workout-soft", race: "bg-race-soft" } as const;
const EDGE = {
  easy: "shadow-[inset_0_-3px_0_var(--color-easy)]",
  long: "shadow-[inset_0_-3px_0_var(--color-long)]",
  workout: "shadow-[inset_0_-3px_0_var(--color-workout)]",
  race: "shadow-[inset_0_-3px_0_var(--color-race)]",
} as const;

// The Today tab: for logging, then a glance at the week. Today's activities and the days before today not logged
// yet, each with Log… (one dialog for done or missed, what was run and notes), this week, and what's next. On a laptop this week's sheet sits beside it, so there's no extra tap
const BACKLOG_DAYS = 3;

export default function TodayTab() {
  const { edits, summaries, today, currentWeek, selectedWeek, editDay, canEdit } = usePlan();
  const { startDate, weekCount, activities } = edits;
  const sorted = [...activities].sort((a, b) => a.date.localeCompare(b.date));
  const before = today ? sorted.filter((a) => a.date < today) : [];
  const unlogged = before.filter((a) => a.status === undefined);

  // Every activity before today seen not logged while on Today, so one logged here stays in the list (with ✓ and
  // Adjust) until you leave, instead of vanishing. Updated during render, as React suggests for state that
  // follows props
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const unseen = unlogged.filter((a) => !seen.has(a.id));
  if (unseen.length > 0) setSeen(new Set([...seen, ...unseen.map((a) => a.id)]));
  // Leaving Today forgets them. Next.js hides a tab you leave rather than unmounting it, so this runs as it's hidden
  useLayoutEffect(() => () => setSeen(new Set()), []);

  if (!today) return <div className="min-h-[60vh]" />;
  const endDate = planEndDate(startDate, weekCount);
  const upcoming = today < startDate;
  const finished = today > endDate;

  const todays = sorted.filter((a) => a.date === today);
  // Not logged yet: up to 3 days with something to log, oldest first, and any day logged since you came to Today
  const kept = before.filter((a) => a.status === undefined || seen.has(a.id));
  const unloggedDays = [...new Set(unlogged.map((a) => a.date))];
  const shownUnloggedDays = new Set(unloggedDays.slice(0, BACKLOG_DAYS));
  const backlogDays = [...new Set(kept.map((a) => a.date))].filter(
    (date) => shownUnloggedDays.has(date) || !unloggedDays.includes(date)
  );
  const moreDays = unloggedDays.length - shownUnloggedDays.size;
  // Only the first Log… on the page is volt: today's first activity to log, or else the oldest before today
  const primaryId = (todays.find((a) => a.status === undefined) ?? (upcoming ? undefined : unlogged[0]))?.id;
  const next = sorted.filter(isRun).find((a) => a.date > today && a.status === undefined);
  const sheetWeek = selectedWeek ?? currentWeek ?? (finished ? summaries.length - 1 : 0);

  let heading: React.ReactNode;
  if (upcoming) {
    const days = Math.round((Date.parse(startDate) - Date.parse(today)) / 86400000);
    heading = (
      <>
        <h2 className="text-lg font-bold">{dayTitle(today)}</h2>
        <p className="text-sm text-muted">
          The plan starts {formatShortDate(startDate, { withWeekday: true })}, in {days} {days === 1 ? "day" : "days"}
        </p>
      </>
    );
  } else if (finished) {
    heading = (
      <>
        <h2 className="text-lg font-bold">{dayTitle(today)}</h2>
        <p className="text-sm text-muted">The plan finished {formatShortDate(endDate, { withWeekday: true })}</p>
      </>
    );
  } else {
    heading = (
      <>
        <h2 className="text-lg font-bold">{dayTitle(today)}</h2>
        <p className="text-sm text-muted">
          Week {(currentWeek ?? 0) + 1} of {weekCount}
        </p>
      </>
    );
  }

  return (
    <div className="md:grid md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:items-start">
      <div className="flex flex-col gap-3 p-4 md:border-r border-line md:min-h-[calc(100dvh-var(--plan-header))]">
        <div className="mb-1">{heading}</div>

        {!upcoming && !finished && (
          <Card title="Today" name="today">
            {todays.length === 0 ? (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted">Nothing planned today.</span>
                {canEdit && (
                  <button onClick={() => editDay(today)} className="link font-semibold">
                    Add a run
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {todays.map((a) => (
                  <LogRow key={a.id} activity={a} primary={a.id === primaryId} />
                ))}
              </div>
            )}
          </Card>
        )}

        {!upcoming && (
          <Card title="Not logged yet" name="not-logged">
            {backlogDays.length > 0 && (
              <div className="flex flex-col gap-3">
                {backlogDays.map((date) => (
                  <section key={date} data-backlog-day={date} aria-label={formatDay(date)} className="flex flex-col gap-2">
                    <h3 className="text-sm text-ink">{formatDay(date)}</h3>
                    {kept
                      .filter((a) => a.date === date)
                      .map((a) => (
                        <LogRow key={a.id} activity={a} primary={a.id === primaryId} />
                      ))}
                  </section>
                ))}
              </div>
            )}
            {moreDays > 0 && (
              <p className="mt-3 text-xs text-muted">
                {moreDays} more {moreDays === 1 ? "day" : "days"} not logged
              </p>
            )}
            {unloggedDays.length === 0 && (
              <p className={`text-sm text-muted ${backlogDays.length > 0 ? "mt-3" : ""}`}>Everything before today is logged.</p>
            )}
          </Card>
        )}

        {currentWeek !== null && (
          <div className="md:hidden">
            <ThisWeekCard index={currentWeek} />
          </div>
        )}

        {next && !finished && (
          <Card title="Next" name="next">
            <NextRun activity={next} />
          </Card>
        )}

        {finished && (
          <p className="text-sm text-muted">
            Insights shows how the plan went: what you ran against the plan, and how it built.
          </p>
        )}
      </div>
      <div className="hidden md:block p-4 lg:p-6 max-w-2xl">
        {summaries.length > 0 && <WeekSheet index={Math.min(sheetWeek, summaries.length - 1)} where="today" />}
      </div>
    </div>
  );
}


