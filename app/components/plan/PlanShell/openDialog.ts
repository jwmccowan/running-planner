// Which of the plan's dialogs is open. The day editor isn't one of them: it lives in the address (?day=)
export type OpenDialog =
  | { kind: "log"; activityId: string }
  | { kind: "generateWeek"; weekStart: string }
  | { kind: "priorWeeks" }
  | { kind: "settings" };
