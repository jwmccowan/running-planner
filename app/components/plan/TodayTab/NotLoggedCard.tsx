import { formatDay, plural } from "@/lib/format";
import type { TodayLog } from "@/lib/logging";
import LogRow from "./LogRow";
import TodayCard from "./TodayCard";

export type NotLoggedCardProps = {
  log: TodayLog;
};

const NotLoggedCard = ({ log }: NotLoggedCardProps) => (
  <TodayCard title="Not logged yet" name="not-logged">
    {log.notLogged.length > 0 && (
      <div className="flex flex-col gap-3">
        {log.notLogged.map((day) => (
          <section key={day.date} data-backlog-day={day.date} aria-label={formatDay(day.date)} className="flex flex-col gap-2">
            <h3 className="text-sm text-ink">{formatDay(day.date)}</h3>
            {day.activities.map((a) => (
              <LogRow key={a.id} activity={a} primary={a.id === log.primaryId} />
            ))}
          </section>
        ))}
      </div>
    )}
    {log.moreDays > 0 && <p className="mt-3 text-xs text-muted">{plural(log.moreDays, "more day")} not logged</p>}
    {log.allLogged && (
      <p className={`text-sm text-muted ${log.notLogged.length > 0 ? "mt-3" : ""}`}>Everything before today is logged.</p>
    )}
  </TodayCard>
);

export default NotLoggedCard;
