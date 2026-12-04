import Link from "next/link";
import AccountMenu from "./AccountMenu";

// Buildweeks' mark: a rising line in a rounded square
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="1.5" width="23" height="23" rx="6" strokeWidth="1.6" opacity=".35" />
      <polyline points="6,18 11,12 14.5,15 20,8" />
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
    <header className="bg-white text-ink border-b border-zinc-200">
      <div className="flex items-center gap-6 h-14 pl-4 pr-2 md:px-6">
        <Link href="/" onClick={onLeave} className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
          <LogoMark />
          Buildweeks
        </Link>
        <nav className="ml-auto flex items-center gap-5 text-sm text-zinc-600">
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
