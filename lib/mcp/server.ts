import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Db } from "../db";
import { todayIso } from "../dates";
import { formatDistance } from "../format";
import { listPlans, loadPlan } from "../plan-store";
import { registerEditTools } from "./edit-tools";
import { formatPlan } from "./plan-text";
import { planStatus, sortPlanSummaries, summarizePlan, type PlanSummary } from "../plan-summary";

export function formatPlanList(summaries: PlanSummary[], today: string): string {
  if (summaries.length === 0) return "You have no plans yet. Create one at buildweeks.app.";
  return sortPlanSummaries(summaries, today)
    .map(
      (s) =>
        `- ${s.name} (id: ${s.id}): ${s.startDate} to ${s.endDate}, ${s.weekCount} weeks, ` +
        `${formatDistance(s.totalDistance)} in total, ${planStatus(s, today)}`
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
        "length, total running distance (what was run on done runs, the plan for the rest, missed runs left out) " +
        "and whether each is current, upcoming or past.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const plans = await listPlans(db, userId);
      return { content: [{ type: "text", text: formatPlanList(plans.map(summarizePlan), todayIso()) }] };
    }
  );

  const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
  server.registerTool(
    "get_plan",
    {
      title: "Get plan",
      description:
        "Get one of the user's training plans: its prior weeks and the app's thresholds, then each week's load " +
        "(distance, change on last week, chronic distance, ideal range and whether the week is inside it, percent " +
        "easy, longest run and how it compares with the previous weeks) and each day's activities with their status and notes. " +
        "Use from and to to get only the weeks you need, e.g. this week and next; the stats still use the whole plan. " +
        "Get plan ids from list_plans.",
      inputSchema: z.object({
        planId: z.string().describe("The plan's id, from list_plans"),
        from: isoDate.optional().describe("Only weeks ending on or after this date (YYYY-MM-DD)"),
        to: isoDate.optional().describe("Only weeks starting on or before this date (YYYY-MM-DD)"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ planId, from, to }) => {
      const plan = await loadPlan(db, planId, userId);
      if (!plan) {
        return {
          isError: true,
          content: [{ type: "text", text: `No plan with id ${planId}. Use list_plans to see the user's plans.` }],
        };
      }
      return { content: [{ type: "text", text: formatPlan(plan, { from, to }) }] };
    }
  );

  registerEditTools(server, db, userId);
  return server;
}
