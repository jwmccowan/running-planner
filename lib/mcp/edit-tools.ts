import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Db } from "../db";
import { limits } from "../limits";
import {
  addActivity,
  changeActivity,
  changeProblem,
  dayProblem,
  DEFAULT_NAMES,
  deleteActivity,
  distanceProblem,
  moveActivity,
  moveProblem,
  updateActivity,
  withKind,
  withNotes,
  type EditProblem,
} from "../plan-edits";
import { activityNameSchema, activityNotesSchema, kmSchema } from "../activity-schema";
import { isoDate } from "../plan-schema";
import { planEndDate } from "../plan-settings";
import { diffPlans } from "../plan-changes";
import { applyChanges, loadPlan, PlanForbiddenError, PlanNotFoundError } from "../plan-store";
import { planProblems } from "../plan-validation";
import { can } from "../roles";
import { RUN_TYPES, type Activity, type ActivityKind, type Plan } from "../types";
import { formatWeeksContaining } from "./plan-text";

// Tools that change one activity. Each loads the plan, applies the same edit as the app (plan-edits), checks it
// like the app does (planProblems) and sends what changed as one batch (applyChanges), straight away and outside
// the browser's undo history. What's here is turning Claude's input into an edit, and the edit's result into text for Claude.

const KINDS = [...RUN_TYPES, "gym"] as const satisfies readonly ActivityKind[];

type Edit = { plan: Plan; message: string; dates: string[] } | { error: string };

const text = (t: string, isError = false): CallToolResult => ({
  ...(isError && { isError: true }),
  content: [{ type: "text", text: t }],
});

const VIEW_ONLY = "Not saved: the user can view this plan but not edit it.";

const label = (a: Activity) => `${a.name} (id: ${a.id})`;

// Why an edit was refused, for Claude. date is the day the edit was for, and activity the one it changed
function problemText(problem: EditProblem, plan: Plan, date: string, activity?: Activity): string {
  switch (problem) {
    case "outside-plan":
      return `${date} is outside the plan, which runs from ${plan.startDate} to ${planEndDate(plan.startDate, plan.weekCount)}.`;
    case "day-full":
      return `${date} already has ${limits.maxActivitiesPerDay} activities, the most a day can have.`;
    case "same-day":
      return `${activity ? label(activity) : "The activity"} is already on ${date}.`;
    case "gym-has-no-distance":
      return "Gym sessions have no distance.";
    case "run-needs-distance":
      return "A run needs a distance.";
    case "distance-run-needs-done":
      return "Only runs marked completed have a distance run. Give status completed as well.";
  }
}

function findActivity(plan: Plan, id: string): Activity | { error: string } {
  return (
    plan.activities.find((a) => a.id === id) ?? {
      error: `No activity with id ${id} in this plan. Use get_plan to see activity ids.`,
    }
  );
}

async function editPlan(db: Db, userId: string, planId: string, edit: (plan: Plan) => Edit): Promise<CallToolResult> {
  try {
    return await applyEdit(db, userId, planId, edit);
  } catch (error) {
    // Claude only gets a plain message: a database error's message has the query and the whole plan in it
    console.error("MCP edit failed", error);
    return text("Not saved: something went wrong in Buildweeks. Try again in a moment.", true);
  }
}

async function applyEdit(db: Db, userId: string, planId: string, edit: (plan: Plan) => Edit): Promise<CallToolResult> {
  const loaded = await loadPlan(db, planId, userId);
  if (!loaded) return text(`No plan with id ${planId}. Use list_plans to see the user's plans.`, true);
  const { plan, role } = loaded;
  if (!can(role, "edit")) return text(VIEW_ONLY, true);

  const result = edit(plan);
  if ("error" in result) return text(result.error, true);

  const problems = planProblems(result.plan);
  if (problems.length > 0) return text(`Not saved: ${problems.join("; ")}.`, true);

  const batch = { batchId: crypto.randomUUID(), label: result.message, changes: diffPlans(plan, result.plan) };
  try {
    const { rejected } = await applyChanges(db, planId, userId, plan.version, [batch]);
    // Someone changed the same activity between loading the plan and saving
    if (rejected.length > 0) return text(`Not saved: ${rejected[0].reason}. Get the plan again and retry.`, true);
  } catch (error) {
    // The user's role changed, or they left the plan, since it was loaded
    if (error instanceof PlanForbiddenError) return text(VIEW_ONLY, true);
    if (error instanceof PlanNotFoundError) return text(`No plan with id ${planId}. Use list_plans to see the user's plans.`, true);
    throw error;
  }
  const weeks = formatWeeksContaining(result.plan, result.dates);
  return text(`${result.message}\n\n${weeks}`);
}

export function registerEditTools(server: McpServer, db: Db, userId: string): void {
  const planId = z.string().describe("The plan's id, from list_plans");
  const activityId = z.string().describe("The activity's id, from get_plan");
  const kind = z
    .enum(KINDS)
    .describe("easy, workout (has intense distance), long, race, or gym (no distance; doesn't count toward load)");
  const name = activityNameSchema;
  const status = z.enum(["planned", "completed", "missed"]);
  const notes = activityNotesSchema;
  const afterEdit = "Returns the changed week(s) with their updated stats.";

  server.registerTool(
    "add_activity",
    {
      title: "Add activity",
      description:
        "Add a run or gym session to a day of one of the user's plans and save it. " +
        `A day can have up to ${limits.maxActivitiesPerDay} activities. ${afterEdit}`,
      inputSchema: z.object({
        planId,
        date: isoDate.describe("The day (YYYY-MM-DD), inside the plan"),
        type: kind,
        distance: kmSchema("Distance").optional().describe("Total distance in km. Required for runs; leave out for gym"),
        intenseDistance: kmSchema("Intense distance")
          .optional()
          .describe("How much of the distance is intense (e.g. the reps of a workout or a race), in km. Default 0"),
        name: name.optional().describe('Display name, e.g. "6x800m" or "Parkrun". Defaults to the type, e.g. "Easy run"'),
        status: status
          .optional()
          .describe("Default planned. completed (as run, at this distance) or missed for a run that's already happened"),
        notes: notes
          .optional()
          .describe("Free text the user sees on the activity: the session's details (e.g. \"6 × 800 m at 5k pace, 90 s jog\")"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    (args) =>
      editPlan(db, userId, args.planId, (plan) => {
        const problem = dayProblem(plan, args.date) ?? distanceProblem(args.type, args);
        if (problem) return { error: problemText(problem, plan, args.date) };
        const activity = withNotes(
          withKind(
            {
              id: crypto.randomUUID(),
              name: args.name ?? DEFAULT_NAMES[args.type],
              date: args.date,
              ...(args.status && args.status !== "planned" && { status: args.status }),
            },
            args.type,
            { distance: args.distance ?? 0, intenseDistance: args.intenseDistance ?? 0 }
          ),
          args.notes ?? ""
        );
        return {
          plan: { ...plan, ...addActivity(plan, activity) },
          message: `Added ${label(activity)} on ${activity.date}.`,
          dates: [activity.date],
        };
      })
  );

  server.registerTool(
    "update_activity",
    {
      title: "Update activity",
      description:
        "Change an activity in one of the user's plans and save it: its type, planned distance, name, status, notes " +
        "or the distance actually run. Only the fields you give change. distance and intenseDistance are the plan; to record " +
        "a run that went differently (e.g. 7 km instead of 8), mark it completed and give actualDistance, and keep " +
        "the plan as it was. Marking a run completed without actualDistance records it as run to plan. Done runs " +
        "count toward load by the distance run; missed runs don't count. To move an activity to another day, use " +
        `move_activity. ${afterEdit}`,
      inputSchema: z.object({
        planId,
        activityId,
        type: kind.optional(),
        distance: kmSchema("Distance")
          .optional()
          .describe("Planned total distance in km, for runs. Required to turn gym into a run"),
        intenseDistance: kmSchema("Intense distance")
          .optional()
          .describe("How much of the planned distance is intense, in km, for runs"),
        name: name.optional().describe("Display name. If it's still the default for its type, it follows a type change"),
        status: status.optional(),
        actualDistance: kmSchema("Distance run").optional().describe("Distance actually run in km, for a completed run"),
        actualIntenseDistance: kmSchema("Intense distance run")
          .optional()
          .describe("How much of the distance actually run was intense, in km, for a completed run"),
        notes: notes
          .optional()
          .describe(
            "Replaces the activity's notes (the session's details, or how it went). Keep what the user wrote unless " +
              "they asked to change it: add to it rather than overwrite. An empty string clears them"
          ),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    ({ planId, activityId, actualDistance, actualIntenseDistance, ...changes }) =>
      editPlan(db, userId, planId, (plan) => {
        const found = findActivity(plan, activityId);
        if ("error" in found) return found;
        const givesActual = actualDistance !== undefined || actualIntenseDistance !== undefined;
        if (!givesActual && Object.values(changes).every((v) => v === undefined)) return { error: "Nothing to change." };

        const { type, ...rest } = changes;
        const activityChanges = {
          ...rest,
          kind: type,
          ...(givesActual && { actual: { distance: actualDistance, intenseDistance: actualIntenseDistance } }),
        };
        const problem = changeProblem(found, activityChanges);
        if (problem) return { error: problemText(problem, plan, found.date, found) };
        const updated = changeActivity(found, activityChanges);
        return {
          plan: { ...plan, ...updateActivity(plan, activityId, activityChanges) },
          message: `Updated ${label(updated)} on ${updated.date}.`,
          dates: [updated.date],
        };
      })
  );

  server.registerTool(
    "move_activity",
    {
      title: "Move activity",
      description:
        "Move an activity in one of the user's plans to another day and save it. " +
        `The day must be inside the plan and have fewer than ${limits.maxActivitiesPerDay} activities. ${afterEdit}`,
      inputSchema: z.object({
        planId,
        activityId,
        date: isoDate.describe("The new day (YYYY-MM-DD), inside the plan"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ planId, activityId, date }) =>
      editPlan(db, userId, planId, (plan) => {
        const found = findActivity(plan, activityId);
        if ("error" in found) return found;
        const problem = moveProblem(plan, found, date);
        if (problem) return { error: problemText(problem, plan, date, found) };
        return {
          plan: { ...plan, ...moveActivity(plan, activityId, date) },
          message: `Moved ${label(found)} from ${found.date} to ${date}.`,
          dates: [found.date, date],
        };
      })
  );

  server.registerTool(
    "delete_activity",
    {
      title: "Delete activity",
      description:
        "Delete an activity from one of the user's plans and save it. It can't be undone from the app. " +
        `To record a run that didn't happen, mark it missed with update_activity instead. ${afterEdit}`,
      inputSchema: z.object({ planId, activityId }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    ({ planId, activityId }) =>
      editPlan(db, userId, planId, (plan) => {
        const found = findActivity(plan, activityId);
        if ("error" in found) return found;
        return {
          plan: { ...plan, ...deleteActivity(plan, activityId) },
          message: `Deleted ${label(found)} from ${found.date}.`,
          dates: [found.date],
        };
      })
  );
}
