import { removeUnusedApps } from "@/lib/connected-apps";
import { getDb } from "@/lib/db";

// Run daily by Vercel Cron (vercel.json), which sends CRON_SECRET as a bearer token. Refused without one, so
// nobody else can run it
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json({ removed: await removeUnusedApps(getDb()) });
}
