"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { scrollToWeek } from "./scrollToWeek";

// Scrolls to a week once `ready` (the browser knows the date and the layout), and again each time you come
// back to the tab: Next.js hides a tab you leave rather than unmounting it, which runs effects' cleanups
export const useOpenAtWeek = (ready: boolean, weekStart: string | undefined) => {
  const opened = useRef(false);
  useLayoutEffect(
    () => () => {
      opened.current = false;
    },
    []
  );
  // The week as it is when the tab opens; changing it later doesn't scroll again
  const open = useEffectEvent(() => scrollToWeek(weekStart));
  useEffect(() => {
    if (opened.current || !ready) return;
    opened.current = true;
    open();
  }, [ready]);
};
