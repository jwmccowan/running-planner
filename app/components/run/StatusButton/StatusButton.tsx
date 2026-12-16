import { nextStatus, statusLabel } from "@/lib/activity-labels";
import type { Activity, ActivityStatus } from "@/lib/types";
import StatusGlyph from "./StatusGlyph";
import { STATUS_CIRCLE } from "./statusCircle";

export type StatusButtonProps = {
  activity: Activity;
  onChange: (id: string, status: ActivityStatus | undefined) => void;
};

// The round button that cycles planned → done → missed, saying what it will do
const StatusButton = ({ activity, onChange }: StatusButtonProps) => {
  const status = activity.status ?? "planned";
  const label = statusLabel(activity.status);
  return (
    <button
      type="button"
      onClick={() => onChange(activity.id, nextStatus(activity.status))}
      data-status={status}
      aria-label={label}
      title={label}
      className={`${STATUS_CIRCLE[status]} ${status === "planned" ? "hover:border-ink-soft" : ""}`}
    >
      <StatusGlyph status={activity.status} />
    </button>
  );
};

export default StatusButton;
