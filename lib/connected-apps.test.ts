import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectApp, isConnected, listConnectedApps } from "./connected-apps";
import type { Db } from "./db";
import * as schema from "./db/schema";

let db: Db;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "drizzle" });
  db = pglite;
});

const ALICE = "alice";
const BOB = "bob";

beforeEach(async () => {
  await db.execute(sql`truncate oauth_client, "user" cascade`);
  await db.insert(schema.user).values([
    { id: ALICE, name: "Alice", email: "alice@example.com" },
    { id: BOB, name: "Bob", email: "bob@example.com" },
  ]);
  await db.insert(schema.oauthClient).values([
    { id: "c1", clientId: "claude-code", name: "Claude Code", redirectUris: ["http://127.0.0.1/cb"] },
    { id: "c2", clientId: "claude-ai", name: "Claude", redirectUris: ["https://claude.ai/cb"] },
  ]);
});

async function connect(userId: string, clientId: string, at: string) {
  const id = `${userId}-${clientId}`;
  await db.insert(schema.oauthConsent).values({ id, userId, clientId, scopes: ["openid"], createdAt: new Date(at) });
  await db
    .insert(schema.oauthRefreshToken)
    .values({ id, token: `r-${id}`, userId, clientId, scopes: ["openid"], createdAt: new Date(at) });
  await db
    .insert(schema.oauthAccessToken)
    .values({ id, token: `a-${id}`, userId, clientId, refreshId: id, scopes: ["openid"] });
}

describe("listConnectedApps", () => {
  it("lists the apps you've allowed, most recent first", async () => {
    await connect(ALICE, "claude-code", "2026-12-01T10:00:00Z");
    await connect(ALICE, "claude-ai", "2026-12-02T10:00:00Z");
    await connect(BOB, "claude-code", "2026-12-02T11:00:00Z");

    expect(await listConnectedApps(db, ALICE)).toEqual([
      {
        clientId: "claude-ai",
        name: "Claude",
        connectedAt: new Date("2026-12-02T10:00:00Z"),
        lastUsedAt: new Date("2026-12-02T10:00:00Z"),
      },
      {
        clientId: "claude-code",
        name: "Claude Code",
        connectedAt: new Date("2026-12-01T10:00:00Z"),
        lastUsedAt: new Date("2026-12-01T10:00:00Z"),
      },
    ]);
  });

  it("is last used when it last got a refresh token", async () => {
    await connect(ALICE, "claude-code", "2026-12-01T10:00:00Z");
    await db.insert(schema.oauthRefreshToken).values({
      id: "later",
      token: "r-later",
      userId: ALICE,
      clientId: "claude-code",
      scopes: ["openid"],
      createdAt: new Date("2026-12-02T09:30:00Z"),
    });
    const [app] = await listConnectedApps(db, ALICE);
    expect(app.lastUsedAt).toEqual(new Date("2026-12-02T09:30:00Z"));
  });

  it("is empty when you haven't connected anything", async () => {
    expect(await listConnectedApps(db, ALICE)).toEqual([]);
  });
});

describe("disconnectApp", () => {
  it("removes your consent and tokens for that app only", async () => {
    await connect(ALICE, "claude-code", "2026-12-01T10:00:00Z");
    await connect(ALICE, "claude-ai", "2026-12-02T10:00:00Z");
    await connect(BOB, "claude-code", "2026-12-02T11:00:00Z");

    await disconnectApp(db, ALICE, "claude-code");

    expect(await isConnected(db, ALICE, "claude-code")).toBe(false);
    expect(await isConnected(db, ALICE, "claude-ai")).toBe(true);
    expect(await isConnected(db, BOB, "claude-code")).toBe(true);
    const tokens = await db.select({ id: schema.oauthRefreshToken.id }).from(schema.oauthRefreshToken);
    expect(tokens.map((t) => t.id).sort()).toEqual(["alice-claude-ai", "bob-claude-code"]);
    const accessTokens = await db.select({ id: schema.oauthAccessToken.id }).from(schema.oauthAccessToken);
    expect(accessTokens.map((t) => t.id).sort()).toEqual(["alice-claude-ai", "bob-claude-code"]);
  });
});
