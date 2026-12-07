import { and, desc, eq, lt, max, notExists } from "drizzle-orm";
import type { Db } from "./db";
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from "./db/schema";

// Apps (e.g. Claude) that a user has allowed to use their plans through /mcp

export type ConnectedApp = {
  clientId: string;
  name: string | null; // chosen by the app itself, so only a hint
  connectedAt: Date | null;
  lastUsedAt: Date | null; // when it last got tokens; apps refresh about hourly while in use
};

export async function listConnectedApps(db: Db, userId: string): Promise<ConnectedApp[]> {
  const rows = await db
    .selectDistinctOn([oauthConsent.clientId], {
      clientId: oauthConsent.clientId,
      name: oauthClient.name,
      connectedAt: oauthConsent.createdAt,
    })
    .from(oauthConsent)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
    .where(eq(oauthConsent.userId, userId))
    .orderBy(oauthConsent.clientId, desc(oauthConsent.createdAt));
  const tokens = await db
    .select({ clientId: oauthRefreshToken.clientId, lastUsedAt: max(oauthRefreshToken.createdAt) })
    .from(oauthRefreshToken)
    .where(eq(oauthRefreshToken.userId, userId))
    .groupBy(oauthRefreshToken.clientId);
  const lastUsed = new Map(tokens.map((t) => [t.clientId, t.lastUsedAt]));
  return rows
    .map((row) => ({ ...row, lastUsedAt: lastUsed.get(row.clientId) ?? null }))
    .sort((a, b) => (b.connectedAt?.getTime() ?? 0) - (a.connectedAt?.getTime() ?? 0));
}

export async function isConnected(db: Db, userId: string, clientId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: oauthConsent.id })
    .from(oauthConsent)
    .where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)))
    .limit(1);
  return !!row;
}

// Removes the consent and the app's tokens, so it can't refresh or call /mcp again
export async function disconnectApp(db: Db, userId: string, clientId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .delete(oauthAccessToken)
      .where(and(eq(oauthAccessToken.userId, userId), eq(oauthAccessToken.clientId, clientId)));
    await tx
      .delete(oauthRefreshToken)
      .where(and(eq(oauthRefreshToken.userId, userId), eq(oauthRefreshToken.clientId, clientId)));
    await tx.delete(oauthConsent).where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)));
  });
}

// Anyone can register an app, and most never get allowed by anyone, so apps nobody has allowed are removed once
// they're this old. One that comes back after that has to register again
export const UNUSED_APP_MAX_AGE_DAYS = 7;

export async function removeUnusedApps(db: Db, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - UNUSED_APP_MAX_AGE_DAYS * 24 * 60 * 60 * 1000);
  const allowed = db.select({ id: oauthConsent.id }).from(oauthConsent).where(eq(oauthConsent.clientId, oauthClient.clientId));
  const removed = await db
    .delete(oauthClient)
    .where(and(lt(oauthClient.createdAt, cutoff), notExists(allowed)))
    .returning({ clientId: oauthClient.clientId });
  return removed.length;
}
