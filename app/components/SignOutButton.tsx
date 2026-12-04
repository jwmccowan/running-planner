"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
  }

  return (
    <button
      onClick={handleSignOut}
      className="shrink-0 whitespace-nowrap px-2 py-1 rounded border border-line-strong hover:bg-surface text-ink-soft"
    >
      Sign out
    </button>
  );
}
