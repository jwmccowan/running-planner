"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime, formatTimeAgo } from "@/lib/format";

const subscribeNever = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// The server only knows UTC, so it renders the connected time in UTC and the browser
// re-renders it in the user's time zone. "Last used" is relative to when the page was rendered.
export default function ConnectedAppTimes({
  connectedAt,
  lastUsedAt,
  renderedAt,
}: {
  connectedAt: Date | null;
  lastUsedAt: Date | null;
  renderedAt: Date;
}) {
  const timeZone = useSyncExternalStore(subscribeNever, browserTimeZone, () => "UTC");
  const parts = [
    connectedAt && `Connected ${formatDateTime(connectedAt, timeZone)}`,
    lastUsedAt && `last used ${formatTimeAgo(lastUsedAt, renderedAt)}`,
  ].filter(Boolean);
  return <div className="text-zinc-500">{parts.join(" · ")}</div>;
}
