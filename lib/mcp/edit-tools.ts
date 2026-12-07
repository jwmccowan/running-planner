import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { syncActual } from "../actuals";
import type { Db } from "../db";
import { addDays } from "../dates";
import { limits } from "../limits";
import { DEFAULT_NAMES } from "../plan-edits";
import { isoDate } from "../plan-schema";
import { planEndDate } from "../plan-settings";
import { loadPlan, PlanConflictError, PlanNotFoundError, savePlan } from "../plan-store";
import { planProblems } from "../plan-validation";
import {
  RUN_TYPES,
  type Activity,
  type ActivityStatus,
  type ActualDistances,
  type GymSession,
  type Plan,
  type RunType,
} from "../types";
import { formatWeeksContaining } from "./plan-text";

// Tools that change one activity. Each loads the plan, applies the edit, checks it like the app does
// (planProblems) and saves it with the version check, straight away and outside the browser's undo history.

type Kind = RunType | "gym";
const KINDS = [...RUN_TYPES, "gym"] as const satisfies readonly Kind[];

type Edit = { plan: Plan; message: string; dates: string[] } | { error: string };

const text = (t: string, isError = false): CallToolResult => ({
  ...(isError && { isError: true }),
  content: [{ type: "text", text: t }],
});

const kindOf = (a: Activity): Kind => (a.type === "run" ? a.runType : "gym");
const label = (a: Activity) => `${a.name} (id: ${a.id})`;

type Distances = { distance: number; intenseDistance: number; actual?: ActualDistances };

// Gym sessions have no distance, and only done runs keep a distance run (see syncActual)
function withKind(base: Omit<GymSession, "type">, distances: Distances, kind: Kind): Activity {
  if (kind === "gym") return { ...base, type: "gym" };
  return syncActual({ ...base, ...distances, type: "run", runType: kind });
}

const GYM_HAS_NO_DISTANCE = "Gym sessions have no distance.";

function statusFrom(status: "planned" | ActivityStatus | undefined): { status?: ActivityStatus } {
  return status === undefined || status === "planned" ? {} : { status };
}

// Given notes replace the old ones, and an empty string clears them
function notesFrom(given: string | undefined, old: string | undefined): { notes?: string } {
  const notes = given ?? old;
  return notes ? { notes } : {};
}

function outsidePlan(plan: Plan, date: string): string | null {
  if (date >= plan.startDate && date < addDays(plan.startDate, plan.weekCount * 7)) return null;
  return `${date} is outside the plan, which runs from ${plan.startDate} to ${planEndDate(plan.startDate, plan.weekCount)}.`;
}

function dayFull(plan: Plan, date: string): string | null {
  if (plan.activities.filter((a) => a.date === date).length < limits.maxActivitiesPerDay) return null;
  return `${date} already has ${limits.maxActivitiesPerDay} activities, the most a day can have.`;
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
  const plan = await loadPlan(db, planId, userId);
  if (!plan) return text(`No plan with id ${planId}. Use list_plans to see the user's plans.`, true);

  const result = edit(plan);
  if ("error" in result) return text(result.error, true);

  const problems = planProblems(result.plan);
  if (problems.length > 0) return text(`Not saved: ${problems.join("; ")}.`, true);

  try {
    await savePlan(db, result.plan, userId);
  } catch (error) {
    // loadPlan already found the plan, so not found here means the user can only view it
    if (error instanceof PlanNotFoundError) return text("Not saved: the user can view this plan but not edit it.", true);
    if (error instanceof PlanConflictError) {
      return text("Not saved: the plan changed while saving. Get the plan again and retry.", true);
    }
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
  const name = z.string().trim().min(1).max(limits.maxNameLength);
  const distance = z.number().min(0).max(limits.maxActivityDistanceKm);
  const status = z.enum(["planned", "completed", "missed"]);
  const notes = z.string().trim().max(limits.maxNotesLength);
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
        distance: distance.optional().describe("Total distance in km. Required for runs; leave out for gym"),
        intenseDistance: distance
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
        const problem = outsidePlan(plan, args.date) ?? dayFull(plan, args.date);
        if (problem) return { error: problem };
        const givesDistance = args.distance !== undefined || args.intenseDistance !== undefined;
        if (args.type === "gym" && givesDistance) return { error: GYM_HAS_NO_DISTANCE };
        if (args.type !== "gym" && args.distance === undefined) return { error: "A run needs a distance." };
        const activity = withKind(
          {
            id: crypto.randomUUID(),
            name: args.name ?? DEFAULT_NAMES[args.type],
            date: args.date,
            ...statusFrom(args.status),
            ...(args.notes && { notes: args.notes }),
          },
          { distance: args.distance ?? 0, intenseDistance: args.intenseDistance ?? 0 },
          args.type
        );
        return {
          plan: { ...plan, activities: [...plan.activities, activity] },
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
        distance: distance.optional().describe("Planned total distance in km, for runs. Required to turn gym into a run"),
        intenseDistance: distance.optional().describe("How much of the planned distance is intense, in km, for runs"),
        name: name.optional().describe("Display name. If it's still the default for its type, it follows a type change"),
        status: status.optional(),
        actualDistance: distance.optional().describe("Distance actually run in km, for a completed run"),
        actualIntenseDistance: distance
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

        const newKind = changes.type ?? kindOf(found);
        const givesDistance = changes.distance !== undefined || changes.intenseDistance !== undefined || givesActual;
        if (newKind === "gym" && givesDistance) return { error: GYM_HAS_NO_DISTANCE };
        // A gym session that becomes a run has no plan to keep
        const oldRun = found.type === "run" ? found : null;
        const plannedDistance = changes.distance ?? oldRun?.distance;
        if (newKind !== "gym" && plannedDistance === undefined) return { error: "A run needs a distance." };
        const plannedIntense = changes.intenseDistance ?? oldRun?.intenseDistance ?? 0;
        // What was run so far: the earlier record, or the plan for a run that's only now done
        const ran = oldRun?.actual ?? { distance: plannedDistance ?? 0, intenseDistance: plannedIntense };
        // Like the app's day editor: a name that's still the default follows the type
        const keepsDefaultName = changes.name === undefined && found.name === DEFAULT_NAMES[kindOf(found)];
        const updated = withKind(
          {
            id: found.id,
            date: found.date,
            name: changes.name ?? (keepsDefaultName ? DEFAULT_NAMES[newKind] : found.name),
            ...statusFrom(changes.status ?? found.status),
            ...notesFrom(changes.notes, found.notes),
          },
          {
            distance: plannedDistance ?? 0,
            intenseDistance: plannedIntense,
            actual: {
              distance: actualDistance ?? ran.distance,
              intenseDistance: actualIntenseDistance ?? ran.intenseDistance,
            },
          },
          newKind
        );
        if (givesActual && updated.type === "run" && !updated.actual) {
          return { error: "Only runs marked completed have a distance run. Give status completed as well." };
        }
        return {
          plan: { ...plan, activities: plan.activities.map((a) => (a.id === activityId ? updated : a)) },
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
        if (found.date === date) return { error: `${label(found)} is already on ${date}.` };
        const problem = outsidePlan(plan, date) ?? dayFull(plan, date);
        if (problem) return { error: problem };
        return {
          plan: { ...plan, activities: plan.activities.map((a) => (a.id === activityId ? { ...a, date } : a)) },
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
          plan: { ...plan, activities: plan.activities.filter((a) => a.id !== activityId) },
          message: `Deleted ${label(found)} from ${found.date}.`,
          dates: [found.date],
        };
      })
  );
}
