import type { Activity } from "@/lib/types";

// Each run type has its hue (DESIGN.md): a planned run is an outline with a coloured left edge, a done run is filled
// with its tint. Missed runs and gym sessions (which don't count toward load) lose their colour behind a dashed outline.
// The name and distance stay ink, since easy and long are too light to carry text
const RUN_COLORS = {
  easy: { planned: "border-line border-l-easy bg-paper", done: "border-easy-soft border-l-easy bg-easy-soft" },
  long: { planned: "border-line border-l-long bg-paper", done: "border-long-soft border-l-long bg-long-soft" },
  workout: { planned: "border-line border-l-workout bg-paper", done: "border-workout-soft border-l-workout bg-workout-soft" },
  race: { planned: "border-line border-l-race bg-paper", done: "border-race-soft border-l-race bg-race-soft" },
} as const;

const RECEDING = "border border-dashed border-faint bg-paper text-muted";

export const chipColor = (activity: Activity): string => {
  if (activity.type === "gym" || activity.status === "missed") return RECEDING;
  const colors = RUN_COLORS[activity.runType];
  return `border border-l-[3px] text-ink ${activity.status === "completed" ? colors.done : colors.planned}`;
};
