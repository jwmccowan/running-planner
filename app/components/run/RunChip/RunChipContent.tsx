import { runName, showsDistance } from "@/lib/activity-labels";
import type { Activity } from "@/lib/types";
import ChipDistance from "../ChipDistance";

export type RunChipContentProps = {
  activity: Activity;
  showNotes: boolean;
};

// Name on the left, distance on the right, and the notes on a line underneath
const RunChipContent = ({ activity, showNotes }: RunChipContentProps) => {
  const missed = activity.status === "missed";
  const run = activity.type === "run" && showsDistance(activity) ? activity : null;
  const struck = missed ? "line-through" : "";
  return (
    <>
      <span className="flex items-baseline gap-2 min-w-0">
        <span className={`truncate ${struck}`}>{runName(activity)}</span>
        {missed && <span className="text-xs text-muted shrink-0">missed</span>}
        {run && (
          <span className={`ml-auto shrink-0 font-semibold tabular-nums ${missed ? "line-through font-normal" : ""}`}>
            <ChipDistance run={run} />
          </span>
        )}
      </span>
      {showNotes && activity.notes && (
        <span data-activity-notes className="block truncate text-xs text-ink-soft opacity-80">
          {activity.notes}
        </span>
      )}
    </>
  );
};

export default RunChipContent;
