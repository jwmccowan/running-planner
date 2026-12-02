import { PGlite } from "@electric-sql/pglite";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import * as schema from "../db/schema";
import { createPlan } from "../plan-store";
import type { PlanSummary } from "../plan-summary";
import { createMcpServer, formatPlanList } from "./server";

let db: Db;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "drizzle" });
  db = pglite;
});

const ALICE = "alice";
const BOB = "bob";

beforeEach(async () => {
  await db.execute(sql`truncate plans, "user" cascade`);
  await db.insert(schema.user).values([
    { id: ALICE, name: "Alice", email: "alice@example.com" },
    { id: BOB, name: "Bob", email: "bob@example.com" },
  ]);
});

// A 2025-era JSON-RPC call over HTTP, the way the Inspector sends it
async function call(userId: string, method: string, params: object = {}) {
  const response = await createMcpHandler(() => createMcpServer(db, userId)).fetch(
    new Request("http://localhost/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    })
  );
  const body = await response.text();
  const json = body.startsWith("{") ? body : body.split("\n").find((line) => line.startsWith("data: "))!.slice(6);
  return JSON.parse(json).result;
}

describe("list_plans", () => {
  it("lists only the caller's plans", async () => {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 8 }, ALICE);
    await createPlan(db, { name: "Bob's plan", startDate: "2026-12-07", weekCount: 4 }, BOB);

    const result = await call(ALICE, "tools/call", { name: "list_plans", arguments: {} });

    expect(result.content).toEqual([
      { type: "text", text: expect.stringContaining(`Spring build (id: ${plan.id}): 2026-12-07 to 2027-01-31`) },
    ]);
    expect(JSON.stringify(result.content)).not.toContain("Bob's plan");
  });

  it("is listed as a read-only tool", async () => {
    const { tools } = await call(ALICE, "tools/list");
    expect(tools.map((t: { name: string; annotations?: { readOnlyHint?: boolean } }) => [t.name, t.annotations?.readOnlyHint])).toEqual([
      ["list_plans", true],
    ]);
  });
});

describe("formatPlanList", () => {
  const summary = (id: string, startDate: string, endDate: string): PlanSummary => ({
    id,
    name: `Plan ${id}`,
    startDate,
    endDate,
    weekCount: 4,
    totalDistance: 120.25,
  });

  it("puts current plans first and shows distance and status", () => {
    const text = formatPlanList(
      [summary("past", "2026-01-05", "2026-02-01"), summary("now", "2026-11-30", "2026-12-27")],
      "2026-12-02"
    );
    expect(text).toBe(
      "- Plan now (id: now): 2026-11-30 to 2026-12-27, 4 weeks, 120.3 km planned, current\n" +
        "- Plan past (id: past): 2026-01-05 to 2026-02-01, 4 weeks, 120.3 km planned, past"
    );
  });

  it("says so when there are no plans", () => {
    expect(formatPlanList([], "2026-12-02")).toBe("You have no plans yet. Create one at buildweeks.app.");
  });
});
