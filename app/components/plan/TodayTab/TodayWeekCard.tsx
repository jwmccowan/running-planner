"use client";

import { missedRunEffectText, formatPercentOf } from "@/lib/big-steps";
import { WEEKDAY_LETTERS, WEEKDAYS, weekDates } from "@/lib/dates";
import { formatDistance, formatWeekRange } from "@/lib/format";
import { acuteLevelWords } from "@/lib/levels";
import { usePlan } from "../plan-context";
import TodayCard from "./TodayCard";
import WeekDay from "./WeekDay";

export type TodayWeekCardProps = {
  index: number;
};

// This week at a glance on a phone: what's been run, against the last four, and the seven days
const TodayWeekCard = ({ index }: TodayWeekCardProps) => {
  const { summaries, byWeek, today, effects, openWeek } = usePlan();
  const s = summaries[index];
  const activities = byWeek.get(s.startDate) ?? [];
  const ran = s.plannedDistance > 0 ? (s.ranDistance / s.plannedDistance) * 100 : 0;
  const rest = s.plannedDistance > 0 ? (Math.max(0, s.acuteDistance - s.ranDistance) / s.plannedDistance) * 100 : 0;
  const effect = effects.find((e) => e.week === index + 1);
  return (
    <TodayCard title={`This week · ${formatWeekRange(s.startDate, s.endDate)}`} name="this-week">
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
        {weekDates(s.startDate).map((date, i) => (
          <WeekDay
            key={date}
            weekday={WEEKDAYS[i]}
            letter={WEEKDAY_LETTERS[i]}
            isToday={date === today}
            activities={activities.filter((a) => a.date === date)}
          />
        ))}
      </ol>
      {effect && <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-[13px] leading-snug">{missedRunEffectText(effect)}</p>}
      <button onClick={() => openWeek(index)} className="link mt-3 text-sm font-semibold">
        Open week
      </button>
    </TodayCard>
  );
};

export default TodayWeekCard;
