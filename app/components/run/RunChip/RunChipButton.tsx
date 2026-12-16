import { activityLabel } from "@/lib/activity-labels";
import type { Activity } from "@/lib/types";
import { chipColor } from "../runColors";
import RunChipContent from "./RunChipContent";

export type RunChipButtonProps = {
  activity: Activity;
  action: string; // what clicking it does, for screen readers
  onClick: () => void;
  showNotes?: boolean;
  className?: string;
};

// A run chip that opens something: its day, or its log
const RunChipButton = ({ activity, action, onClick, showNotes = false, className = "" }: RunChipButtonProps) => {
  const label = activityLabel(activity);
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={`${label}. ${action}`}
      className={`block w-full min-w-0 rounded-md px-2.5 py-1.5 text-left text-sm hover:shadow-sm ${chipColor(activity)} ${className}`}
    >
      <RunChipContent activity={activity} showNotes={showNotes} />
    </button>
  );
};

export default RunChipButton;
