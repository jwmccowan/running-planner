import { useSyncExternalStore } from "react";

// Whether a media query matches, or null on the server and before hydration, when it isn't known yet
export function useMediaQuery(query: string): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => null
  );
}

// Tailwind's md breakpoint: a laptop gets side panels, a phone bottom sheets and a tab bar
export const DESKTOP_QUERY = "(min-width: 768px)";
