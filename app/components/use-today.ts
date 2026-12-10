import { useSyncExternalStore } from "react";
import { todayIso } from "@/lib/dates";

const msUntilTomorrow = () => {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
};

// The date changes at midnight, and a page left open overnight (a phone tab, a laptop that slept) can come back
// on a later day. Timers in a hidden or sleeping page can run late, so coming back to it checks too.
const subscribeToDate = (onChange: () => void) => {
  let timer: ReturnType<typeof setTimeout>;
  const checkAtMidnight = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      onChange();
      checkAtMidnight();
    }, msUntilTomorrow() + 1000);
  };
  const checkOnReturn = () => {
    if (document.visibilityState !== "visible") return;
    onChange();
    checkAtMidnight();
  };
  checkAtMidnight();
  document.addEventListener("visibilitychange", checkOnReturn);
  window.addEventListener("focus", checkOnReturn);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", checkOnReturn);
    window.removeEventListener("focus", checkOnReturn);
  };
};

// The user's local date. The server only knows its own (UTC) date, so it renders with serverToday
// (or nothing) and the browser re-renders with the local date.
export const useToday = <T extends string | null>(serverToday: T): string | T =>
  useSyncExternalStore<string | T>(subscribeToDate, todayIso, () => serverToday);
