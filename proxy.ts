import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Sends visitors with no session cookie to sign-in before the page starts
// rendering, so navigating there doesn't flash a blank page. Only an
// optimistic check: pages still verify the session with requireUser().
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/sign-in", request.url));
}

export const config = {
  matcher: ["/", "/account", "/plans/:path*"],
};
