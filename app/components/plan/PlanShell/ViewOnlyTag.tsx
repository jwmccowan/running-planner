import { Eye } from "lucide-react";

// In place of the save status for someone who can see the plan but not change it
const ViewOnlyTag = () => (
  <span
    data-view-only
    title="You can see this plan but not change it."
    className="ml-auto px-1 py-1 text-sm whitespace-nowrap flex items-center gap-1 text-muted"
  >
    <Eye size={14} aria-hidden />
    View only
  </span>
);

export default ViewOnlyTag;
