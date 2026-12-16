"use client";

import { useLayoutEffect, useState } from "react";
import type { Activity } from "@/lib/types";

// The activities before today that have been shown not logged since you came to Today, so one logged here
// stays in the list (with ✓ and Adjust) until you leave, instead of vanishing
export const useSeenOnToday = (notLogged: Activity[]): ReadonlySet<string> => {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  // Updated during render, as React suggests for state that follows props
  const unseen = notLogged.filter((a) => !seen.has(a.id));
  if (unseen.length > 0) setSeen(new Set([...seen, ...unseen.map((a) => a.id)]));
  // Leaving Today forgets them. Next.js hides a tab you leave rather than unmounting it, so this runs as it's hidden
  useLayoutEffect(() => () => setSeen(new Set()), []);
  return seen;
};
