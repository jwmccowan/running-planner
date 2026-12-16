import { activityLabel } from "@/lib/activity-labels";
import type { Activity } from "@/lib/types";
import { chipColor } from "../runColors";
import RunChipContent from "./RunChipContent";

export type RunChipProps = {
  activity: Activity;
  showNotes?: boolean;
  className?: string;
};

// A run as a row in the week sheet or on Today: coloured by type, name on the left and distance on the right.
// Planned is outlined, done filled, missed and gym dashed (DESIGN.md)
const RunChip = ({ activity, showNotes = false, className = "" }: RunChipProps) => (
  <span
    title={activityLabel(activity)}
    className={`block w-full min-w-0 rounded-md px-2.5 py-1.5 text-left text-sm ${chipColor(activity)} ${className}`}
  >
    <RunChipContent activity={activity} showNotes={showNotes} />
  </span>
);

export default RunChip;
