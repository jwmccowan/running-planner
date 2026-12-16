"use client";

import { useEffect, useRef } from "react";
import { scrollToWeek } from "./scrollToWeek";

// Keeps the panel's week in view in the calendar as it changes (‹ and › in the panel, a week in the load chart)
export const useFollowWeek = (weekStart: string | undefined) => {
  const followed = useRef(weekStart);
  useEffect(() => {
    if (weekStart === followed.current) return;
    followed.current = weekStart;
    scrollToWeek(weekStart);
  }, [weekStart]);
};
