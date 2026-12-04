import Link from "next/link";
import AccountMenu from "./AccountMenu";

// Buildweeks' mark: an ink rising line on a volt tile
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 26 26" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect width="26" height="26" rx="7" className="fill-volt" />
      <polyline points="6,18 11,12 14.5,15 20,8" className="stroke-on-volt" />
    </svg>
  );
}

// onLeave is for pages with work to save: it can cancel navigating away, or return a promise
// that signing out waits for. Help opens in a new tab instead so nothing is lost
export default function SiteHeader({
  user,
  onLeave,
}: {
  user?: { email: string; name: string };
  onLeave?: (e: React.MouseEvent) => Promise<void> | void;
}) {
  return (
    <header className="bg-paper text-ink border-b border-line">
      <div className="flex items-center gap-6 h-14 pl-4 pr-2 md:px-6">
        <Link href="/" onClick={onLeave} className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
          <LogoMark />
          Buildweeks
        </Link>
        <nav className="ml-auto flex items-center gap-5 text-sm text-muted">
          <Link
            href="/help"
            {...(onLeave && { target: "_blank", rel: "noopener" })}
            className={`hover:text-ink ${user ? "hidden md:block" : "pr-2 md:pr-0"}`}
          >
            How it works
          </Link>
          {user && <AccountMenu user={user} onLeave={onLeave} />}
        </nav>
      </div>
    </header>
  );
}
