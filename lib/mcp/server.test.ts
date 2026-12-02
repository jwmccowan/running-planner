import { PGlite } from "@electric-sql/pglite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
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

async function connect(userId: string): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(db, userId).connect(serverTransport);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(clientTransport);
  return client;
}

describe("list_plans", () => {
  it("lists only the caller's plans", async () => {
    const plan = await createPlan(db, { name: "Spring build", startDate: "2026-12-07", weekCount: 8 }, ALICE);
    await createPlan(db, { name: "Bob's plan", startDate: "2026-12-07", weekCount: 4 }, BOB);

    const client = await connect(ALICE);
    const result = await client.callTool({ name: "list_plans", arguments: {} });

    expect(result.content).toEqual([
      { type: "text", text: expect.stringContaining(`Spring build (id: ${plan.id}): 2026-12-07 to 2027-01-31`) },
    ]);
    expect(JSON.stringify(result.content)).not.toContain("Bob's plan");
  });

  it("is listed as a read-only tool", async () => {
    const client = await connect(ALICE);
    const { tools } = await client.listTools();
    expect(tools.map((t) => [t.name, t.annotations?.readOnlyHint])).toEqual([["list_plans", true]]);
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
