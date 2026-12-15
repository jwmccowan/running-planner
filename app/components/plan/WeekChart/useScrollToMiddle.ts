"use client";

import { useEffect, type RefObject } from "react";

// Scrolls a container sideways so x is in its middle, if it scrolls. Again when x or the container's width
// changes, so it's centred once the container has been measured
export const useScrollToMiddle = (ref: RefObject<HTMLElement | null>, x: number | null, containerWidth: number) => {
  useEffect(() => {
    const element = ref.current;
    if (!element || x === null || element.scrollWidth <= element.clientWidth) return;
    element.scrollLeft = x - element.clientWidth / 2;
  }, [ref, x, containerWidth]);
};
