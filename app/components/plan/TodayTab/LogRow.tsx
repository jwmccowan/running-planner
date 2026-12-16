"use client";

import { Check } from "lucide-react";
import { runName } from "@/lib/activity-labels";
import { formatDay } from "@/lib/format";
import type { Activity } from "@/lib/types";
import RunChip, { RunChipButton } from "../../run/RunChip";
import { usePlan } from "../plan-context";

export type LogRowProps = {
  activity: Activity;
  primary: boolean; // the page's one volt Log…
};

const BUTTON = "min-h-10 rounded-lg border px-4 text-sm font-semibold";

const LOG_BUTTON = {
  primary: `${BUTTON} border-volt bg-volt text-on-volt hover:bg-volt-strong`,
  log: `${BUTTON} border-line-strong bg-paper text-ink hover:bg-surface`,
  adjust: "link min-h-10 text-sm font-semibold",
} as const;

// One activity to log: the run (tapping it opens the log dialog), its notes, and Log…, or once it's logged a ✓
// and Adjust. Log… and Adjust are the same button, so focus comes back to it when the dialog closes.
// On a viewer's plan it's the run and its ✓, with nothing to tap
const LogRow = ({ activity, primary }: LogRowProps) => {
  const { logActivity, canEdit } = usePlan();
  const logged = activity.status !== undefined;
  const name = `${runName(activity)}, ${formatDay(activity.date)}`;
  const buttonStyle = logged ? "adjust" : primary ? "primary" : "log";
  const log = () => logActivity(activity.id);
  return (
    <div data-log-row={activity.id} className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        {canEdit ? (
          <RunChipButton activity={activity} onClick={log} action={logged ? "Adjust" : "Log"} showNotes />
        ) : (
          <RunChip activity={activity} showNotes />
        )}
      </div>
      <div className={`flex shrink-0 items-center justify-end gap-2 ${canEdit ? "min-w-[4.5rem]" : ""}`}>
        {activity.status === "completed" && <Check size={16} strokeWidth={3} aria-hidden data-logged-tick />}
        {canEdit && (
          <button
            type="button"
            onClick={log}
            aria-label={`${name}: ${logged ? "adjust" : "log"}`}
            className={LOG_BUTTON[buttonStyle]}
          >
            {logged ? "Adjust" : "Log…"}
          </button>
        )}
      </div>
    </div>
  );
};

export default LogRow;
