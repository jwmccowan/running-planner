"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMenu } from "@/app/hooks/useMenu";
import { authClient } from "@/lib/auth-client";
import AppearanceSwitch from "../AppearanceSwitch";
import { initials } from "./initials";

export type AccountMenuProps = {
  user: { email: string; name: string };
  // Saves the page's edits before a link leaves it; it can prevent leaving
  onLeave?: (e: React.MouseEvent) => Promise<void> | void;
};

// The signed-in account, with Account, Sign out and Appearance
const AccountMenu = ({ user, onLeave }: AccountMenuProps) => {
  const { email } = user;
  const firstName = user.name.trim().split(/\s+/)[0] || email;
  const { open, menu, button, toggle, close } = useMenu();
  const router = useRouter();

  const handleSignOut = async (e: React.MouseEvent) => {
    const saving = onLeave?.(e);
    if (e.defaultPrevented) return;
    close();
    // Save the page's last edits while still signed in
    await saving;
    await authClient.signOut();
    router.push("/sign-in");
  };

  return (
    <div ref={menu} className="relative">
      <button
        ref={button}
        onClick={toggle}
        aria-expanded={open}
        aria-label={`Account: ${email}`}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-surface max-md:p-2"
      >
        <span
          aria-hidden="true"
          className="hidden md:flex size-7 items-center justify-center rounded-full bg-line text-xs font-semibold text-ink-soft"
        >
          {initials(user)}
        </span>
        <span className="hidden md:inline truncate max-w-40 text-ink">{firstName}</span>
        <span className="md:hidden">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="4" y1="6" x2="18" y2="6" />
            <line x1="4" y1="11" x2="18" y2="11" />
            <line x1="4" y1="16" x2="18" y2="16" />
          </svg>
          <span className="sr-only">Menu</span>
        </span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" className="hidden md:block">
          <polyline points="3,4.5 6,7.5 9,4.5" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 z-40 w-60 rounded border border-line bg-raised text-ink shadow-lg py-1 text-sm">
          <p className="px-3 py-2 text-muted truncate">{email}</p>
          <Link
            href="/help"
            {...(onLeave && { target: "_blank", rel: "noopener" })}
            className="md:hidden block px-3 py-2 hover:bg-surface"
          >
            How it works
          </Link>
          <Link href="/account" onClick={onLeave} className="block px-3 py-2 hover:bg-surface">
            Account
          </Link>
          <button onClick={handleSignOut} className="block w-full text-left px-3 py-2 hover:bg-surface">
            Sign out
          </button>
          <div className="mt-1 border-t border-line pt-1">
            <AppearanceSwitch />
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountMenu;
