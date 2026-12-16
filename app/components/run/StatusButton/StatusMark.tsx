import { STATUS_NAMES } from "@/lib/activity-labels";
import type { Activity } from "@/lib/types";
import StatusGlyph from "./StatusGlyph";
import { STATUS_CIRCLE } from "./statusCircle";

export type StatusMarkProps = {
  activity: Activity;
};

// The status button's circle on a plan you can only view: it says what the status is, and does nothing
const StatusMark = ({ activity }: StatusMarkProps) => {
  const status = activity.status ?? "planned";
  const name = STATUS_NAMES[status];
  return (
    <span role="img" data-status={status} aria-label={name} title={name} className={STATUS_CIRCLE[status]}>
      <StatusGlyph status={activity.status} />
    </span>
  );
};

export default StatusMark;
