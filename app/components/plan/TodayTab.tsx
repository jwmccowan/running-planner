"use client";

import { countedDistances } from "@/lib/actuals";
import { missedRunEffectText, formatPercentOf } from "@/lib/big-steps";
import { WEEKDAY_LETTERS, WEEKDAYS, weekDates, parseDate } from "@/lib/dates";
import { formatDistance, formatNumber, formatShortDate, formatWeekRange } from "@/lib/format";
import { acuteLevelWords } from "@/lib/levels";
import { planEndDate } from "@/lib/plan-settings";
import type { Activity } from "@/lib/types";
import { usePlan } from "./plan-context";
import { RunChip, runName } from "./bits";
import { WeekSheet } from "./WeekSheet";

// "Friday, Dec 4"
function dayTitle(date: string): string {
  return parseDate(date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

// "Fri, Dec 4"
function dayShort(date: string): string {
  return parseDate(date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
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
      <span className="text-ink whitespace-nowrap">{dayShort(activity.date)}</span>
      <RunChip activity={activity} className="max-w-[13rem]" />
    </div>
  );
}

const BUTTON = "min-h-10 rounded-lg border px-4 text-sm font-semibold";

// Done and Missed for a run not logged yet; once logged, what it is and a way to change it
function LogButtons({ activity, hint = false, primary = false }: { activity: Activity; hint?: boolean; primary?: boolean }) {
  const { setStatus, editDay } = usePlan();
  const name = runName(activity);
  if (activity.status !== undefined) {
    return (
      <div className="mt-3 flex items-center gap-3 text-sm">
        <span data-logged={activity.status}>{activity.status === "completed" ? "Done ✓" : "Marked missed"}</span>
        <button onClick={() => setStatus(activity.id, undefined)} className="link font-semibold">
          Change
        </button>
      </div>
    );
  }
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => setStatus(activity.id, "completed")}
          aria-label={`${name}, ${dayShort(activity.date)}: mark done`}
          className={`${BUTTON} ${primary ? "border-volt bg-volt text-on-volt hover:bg-volt-strong" : "border-line-strong bg-paper text-ink hover:bg-surface"}`}
        >
          Done
        </button>
        <button
          onClick={() => setStatus(activity.id, "missed")}
          aria-label={`${name}, ${dayShort(activity.date)}: mark missed`}
          className={`${BUTTON} border-line-strong bg-paper text-ink hover:bg-surface`}
        >
          Missed
        </button>
      </div>
      {hint && activity.type === "run" && (
        <p className="mt-2 text-xs text-muted">
          Ran a different distance? Mark it done, then{" "}
          <button onClick={() => editDay(activity.date)} className="link">
            change it in the day
          </button>
          .
        </p>
      )}
    </>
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
          const runs = activities.filter((a) => a.date === date && a.type === "run");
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

// The Today tab: for logging, then a glance at the week. Today's runs with Done and Missed, the oldest run not
// logged yet, this week, and what's next. On a laptop this week's sheet sits beside it, so there's no extra tap
export default function TodayTab() {
  const { edits, summaries, today, currentWeek, selectedWeek, editDay } = usePlan();
  if (!today) return <div className="min-h-[60vh]" />;
  const { startDate, weekCount, activities } = edits;
  const endDate = planEndDate(startDate, weekCount);
  const sorted = [...activities].sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = today < startDate;
  const finished = today > endDate;

  const todays = sorted.filter((a) => a.date === today);
  const unlogged = sorted.filter((a) => a.date < today && a.status === undefined);
  const next = sorted.find((a) => a.date > today && a.status === undefined && a.type === "run");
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
                <button onClick={() => editDay(today)} className="link font-semibold">
                  Add a run
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {todays.map((a) => (
                  <div key={a.id}>
                    <ActivityLine activity={a} />
                    <LogButtons activity={a} hint primary />
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {!upcoming && (
          <Card title="Not logged yet" name="not-logged">
            {unlogged.length === 0 ? (
              <p className="text-sm text-muted">Everything before today is logged.</p>
            ) : (
              <>
                <ActivityLine activity={unlogged[0]} />
                <LogButtons activity={unlogged[0]} />
                {unlogged.length > 1 && (
                  <p className="mt-2 text-xs text-muted">
                    {unlogged.length - 1} more before today
                  </p>
                )}
              </>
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
            <ActivityLine activity={next} />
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


