import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Db } from "../db";
import { todayIso } from "../dates";
import { formatDistance } from "../format";
import { listPlans } from "../plan-store";
import { planStatus, sortPlanSummaries, summarizePlan, type PlanSummary } from "../plan-summary";

export function formatPlanList(summaries: PlanSummary[], today: string): string {
  if (summaries.length === 0) return "You have no plans yet. Create one at buildweeks.app.";
  return sortPlanSummaries(summaries, today)
    .map(
      (s) =>
        `- ${s.name} (id: ${s.id}): ${s.startDate} to ${s.endDate}, ${s.weekCount} weeks, ` +
        `${formatDistance(s.totalDistance)} planned, ${planStatus(s, today)}`
    )
    .join("\n");
}

export function createMcpServer(db: Db, userId: string): McpServer {
  const server = new McpServer({ name: "buildweeks", version: "0.1.0" });

  server.registerTool(
    "list_plans",
    {
      title: "List plans",
      description:
        "List the user's Buildweeks running training plans with their ids, dates (ISO, weeks start on Monday), " +
        "length, total planned running distance and whether each is current, upcoming or past.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const plans = await listPlans(db, userId);
      return { content: [{ type: "text", text: formatPlanList(plans.map(summarizePlan), todayIso()) }] };
    }
  );

  return server;
}
