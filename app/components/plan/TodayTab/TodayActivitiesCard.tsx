"use client";

import type { Activity } from "@/lib/types";
import { usePlan } from "../plan-context";
import LogRow from "./LogRow";
import TodayCard from "./TodayCard";

export type TodayActivitiesCardProps = {
  today: string;
  activities: Activity[];
  primaryId: string | undefined;
};

const TodayActivitiesCard = ({ today, activities, primaryId }: TodayActivitiesCardProps) => {
  const { editDay, canEdit } = usePlan();
  return (
    <TodayCard title="Today" name="today">
      {activities.length === 0 ? (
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
          {activities.map((a) => (
            <LogRow key={a.id} activity={a} primary={a.id === primaryId} />
          ))}
        </div>
      )}
    </TodayCard>
  );
};

export default TodayActivitiesCard;
