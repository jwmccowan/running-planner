"use client";

import Link from "next/link";
import SiteHeader from "./components/SiteHeader";

export default function Error({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <>
      <SiteHeader />
      <div className="p-4 md:p-6 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight mb-2">Something went wrong</h1>
        <p className="text-sm text-ink-soft mb-4">
          This page couldn&apos;t be loaded. It may be a temporary problem, so try again.
        </p>
        <div className="flex items-center gap-3 text-sm">
          <button
            onClick={() => unstable_retry()}
            className="px-3 py-1 rounded bg-volt text-on-volt font-medium hover:bg-volt-strong"
          >
            Try again
          </button>
          <Link href="/" className="link">
            All plans
          </Link>
        </div>
      </div>
    </>
  );
}
