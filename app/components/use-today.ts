import { useSyncExternalStore } from "react";
import { todayIso } from "@/lib/dates";

const subscribeNever = () => () => {};

// The user's local date. The server only knows its own (UTC) date, so it renders with serverToday
// (or nothing) and the browser re-renders with the local date.
export function useToday<T extends string | null>(serverToday: T): string | T {
  return useSyncExternalStore<string | T>(subscribeNever, todayIso, () => serverToday);
}
