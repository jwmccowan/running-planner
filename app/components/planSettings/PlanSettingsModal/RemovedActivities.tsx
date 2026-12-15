import { formatDistance, formatShortDate } from "@/lib/format";
import type { Activity } from "@/lib/types";

const MAX_LISTED = 5;

const describeActivity = (a: Activity): string => {
  const distance = a.type === "run" ? ` (${formatDistance(a.distance)})` : "";
  return `${formatShortDate(a.date)} · ${a.name}${distance}`;
};

export type RemovedActivitiesProps = { removed: Activity[] };

// The activities new dates would leave outside the plan, which saving deletes
const RemovedActivities = ({ removed }: RemovedActivitiesProps) => {
  const heading =
    removed.length === 1
      ? "1 activity falls outside the plan and will be deleted:"
      : `${removed.length} activities fall outside the plan and will be deleted:`;
  return (
    <div className="mt-4 text-sm border border-line rounded p-3">
      <p className="font-medium mb-1">{heading}</p>
      <ul>
        {removed.slice(0, MAX_LISTED).map((a) => (
          <li key={a.id}>{describeActivity(a)}</li>
        ))}
      </ul>
      {removed.length > MAX_LISTED && <p>and {removed.length - MAX_LISTED} more</p>}
      <p className="mt-2 text-muted">You can undo it.</p>
    </div>
  );
};

export default RemovedActivities;
