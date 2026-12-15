import type { StatusName } from "@/lib/activity-labels";

const CIRCLE = "shrink-0 inline-grid place-items-center size-8 rounded-full border-[1.5px]";

// Done is a filled ✓ in ink, missed a dashed circle, planned an empty one
export const STATUS_CIRCLE = {
  completed: `${CIRCLE} bg-ink border-ink text-paper`,
  missed: `${CIRCLE} border-dashed border-faint text-muted bg-paper`,
  planned: `${CIRCLE} border-faint bg-paper`,
} as const satisfies Record<StatusName, string>;
