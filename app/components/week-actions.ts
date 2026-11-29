import type { ActivityStatus } from "@/lib/types";

// What a week can do, shared by the desktop row and the phone card
export type WeekActions = {
  onToggle: () => void;
  onAddPriorWeeks?: () => void;
  onDayEdit: (date: string) => void;
  onStatusChange: (activityId: string, status: ActivityStatus | undefined) => void;
  onActivityMove: (activityId: string, date: string) => void;
};
