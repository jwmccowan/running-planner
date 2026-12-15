"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

// An element's inner width in pixels as it changes, or 0 until it's measured. Measured before the first paint,
// so what's drawn to fit it doesn't jump
export const useElementWidth = (ref: RefObject<HTMLElement | null>): number => {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
};
