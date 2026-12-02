import { and, desc, eq } from "drizzle-orm";
import type { Db } from "./db";
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from "./db/schema";

// Apps (e.g. Claude) that a user has allowed to use their plans through /mcp

export type ConnectedApp = {
  clientId: string;
  name: string | null; // chosen by the app itself, so only a hint
  connectedAt: Date | null;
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
  return rows.sort((a, b) => (b.connectedAt?.getTime() ?? 0) - (a.connectedAt?.getTime() ?? 0));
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
