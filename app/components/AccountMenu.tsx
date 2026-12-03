"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function AccountMenu({
  email,
  onLeave,
}: {
  email: string;
  onLeave?: (e: React.MouseEvent) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(e: PointerEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function handleSignOut(e: React.MouseEvent) {
    const saving = onLeave?.(e);
    if (e.defaultPrevented) return;
    setOpen(false);
    // Save the page's last edits while still signed in
    await saving;
    await authClient.signOut();
    router.push("/sign-in");
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 hover:bg-white/10 max-md:border-0 max-md:p-2"
      >
        <span className="hidden md:inline truncate max-w-56">{email}</span>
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
        <div className="absolute right-0 top-full mt-2 z-40 w-56 rounded border border-zinc-200 bg-white text-zinc-900 shadow-lg py-1 text-sm">
          <p className="md:hidden px-3 py-2 text-zinc-500 truncate">{email}</p>
          <Link
            href="/help"
            {...(onLeave && { target: "_blank", rel: "noopener" })}
            className="md:hidden block px-3 py-2 hover:bg-zinc-100"
          >
            How it works
          </Link>
          <Link href="/account" onClick={onLeave} className="block px-3 py-2 hover:bg-zinc-100">
            Account
          </Link>
          <button onClick={handleSignOut} className="block w-full text-left px-3 py-2 hover:bg-zinc-100">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
