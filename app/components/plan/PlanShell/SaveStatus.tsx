import { Check, TriangleAlert } from "lucide-react";
import type { AutosaveStatus } from "../../use-autosave";

export type SaveStatusProps = {
  status: AutosaveStatus;
};

const SAVE_STATUS = {
  saved: { label: "Saved", icon: Check, failed: false },
  saving: { label: "Saving…", icon: null, failed: false },
  unsaved: { label: "Saving…", icon: null, failed: false },
  failed: { label: "Not saved", icon: TriangleAlert, failed: true },
  conflict: { label: "Not saved", icon: TriangleAlert, failed: true },
  forbidden: { label: "Not saved", icon: TriangleAlert, failed: true },
} satisfies Record<AutosaveStatus, { label: string; icon: typeof Check | null; failed: boolean }>;

// Quiet while saving and saved, loud only when a save didn't go through
const SaveStatus = ({ status }: SaveStatusProps) => {
  const { label, icon: Icon, failed } = SAVE_STATUS[status];
  const tone = failed ? "text-alert font-medium" : "text-faint";
  return (
    <span
      role="status"
      data-save-status={status}
      className={`ml-auto md:ml-0 px-1 py-1 text-sm whitespace-nowrap flex items-center gap-1 ${tone}`}
    >
      {Icon && <Icon size={14} aria-hidden />}
      {label}
    </span>
  );
};

export default SaveStatus;
