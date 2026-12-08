import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { syncActual } from "./actuals";
import type { Db } from "./db";
import { activities, planMembers, plans, user } from "./db/schema";
import { maxPlansPerUser } from "./env";
import { can, type PlanRole } from "./roles";
import type { Activity, Plan } from "./types";

export class PlanConflictError extends Error {
  constructor(planId: string) {
    super(`Plan ${planId} was changed or deleted since it was loaded`);
    this.name = "PlanConflictError";
  }
}

export class PlanNotFoundError extends Error {
  constructor(planId: string) {
    super(`Plan ${planId} not found`);
    this.name = "PlanNotFoundError";
  }
}

// A member whose role doesn't allow the change, e.g. a viewer saving
export class PlanForbiddenError extends Error {
  constructor(planId: string) {
    super(`You can't change plan ${planId}`);
    this.name = "PlanForbiddenError";
  }
}

export class PlanLimitError extends Error {
  constructor(limit: number) {
    super(`You can have at most ${limit} plans`);
    this.name = "PlanLimitError";
  }
}

type PlanRow = typeof plans.$inferSelect;
type ActivityRow = typeof activities.$inferSelect;

function toActivity(row: ActivityRow): Activity {
  const base = {
    id: row.id,
    name: row.name,
    date: row.date,
    ...(row.status ? { status: row.status } : {}),
    ...(row.notes && { notes: row.notes }),
  };
  if (row.type === "gym") return { ...base, type: "gym" };
  // activities_distance_on_runs keeps the distance columns set on runs
  return {
    ...base,
    type: "run",
    runType: row.runType ?? "easy",
    distance: row.distance ?? 0,
    intenseDistance: row.intenseDistance ?? 0,
    ...(row.actualDistance !== null &&
      row.actualIntenseDistance !== null && {
        actual: { distance: row.actualDistance, intenseDistance: row.actualIntenseDistance },
      }),
  };
}

// Done runs without actual distances (e.g. from a plan file or an older tab) were run as planned
// position keeps the plan's order, so activities on the same day load in the order they were saved
function toActivityRow(planId: string, activity: Activity, position: number): typeof activities.$inferInsert {
  const a = syncActual(activity);
  return {
    planId,
    id: a.id,
    position,
    date: a.date,
    type: a.type,
    runType: a.type === "run" ? a.runType : null,
    name: a.name,
    distance: a.type === "run" ? a.distance : null,
    intenseDistance: a.type === "run" ? a.intenseDistance : null,
    status: a.status ?? null,
    actualDistance: a.type === "run" ? (a.actual?.distance ?? null) : null,
    actualIntenseDistance: a.type === "run" ? (a.actual?.intenseDistance ?? null) : null,
    notes: a.notes?.trim() ? a.notes : null,
  };
}

function toPlan(row: PlanRow, planActivities: Activity[]): Plan {
  return {
    id: row.id,
    name: row.name,
    startDate: row.startDate,
    weekCount: row.weekCount,
    priorWeeklyDistances: row.priorWeeklyDistances,
    priorLongestRun: row.priorLongestRun,
    blockStarts: row.blockStarts,
    version: row.version,
    activities: planActivities,
  };
}

async function activitiesByPlan(db: Db, planIds: string[]): Promise<Map<string, Activity[]>> {
  const byPlan = new Map<string, Activity[]>(planIds.map((id) => [id, []]));
  if (planIds.length === 0) return byPlan;
  const rows = await db
    .select()
    .from(activities)
    .where(inArray(activities.planId, planIds))
    .orderBy(asc(activities.date), asc(activities.position));
  for (const row of rows) byPlan.get(row.planId)?.push(toActivity(row));
  return byPlan;
}

const isMember = (planId: string | typeof plans.id, userId: string) =>
  and(eq(planMembers.planId, planId), eq(planMembers.userId, userId));

// A plan and your role in it. The role isn't part of the plan: it's yours, not the plan's, and the plan is what
// gets saved back, so it never carries a role for the server to have to distrust.
export type LoadedPlan = { plan: Plan; role: PlanRole };

// Plans you're not a member of are reported as not found.
export async function loadPlan(db: Db, id: string, userId: string): Promise<LoadedPlan | null> {
  const [row] = await db
    .select({ plan: plans, role: planMembers.role })
    .from(plans)
    .innerJoin(planMembers, isMember(plans.id, userId))
    .where(eq(plans.id, id));
  if (!row) return null;
  const byPlan = await activitiesByPlan(db, [id]);
  return { plan: toPlan(row.plan, byPlan.get(id) ?? []), role: row.role };
}

// Your role in a plan, or null if you're not a member
async function roleIn(db: Db, planId: string, userId: string): Promise<PlanRole | null> {
  const [member] = await db.select({ role: planMembers.role }).from(planMembers).where(isMember(planId, userId));
  return member?.role ?? null;
}

// The plan if it's been saved since `version` (by another tab, or by Claude), else null.
// Checks the version first, so an unchanged plan costs one small query
export async function loadPlanIfNewer(db: Db, id: string, userId: string, version: number): Promise<Plan | null> {
  const [row] = await db
    .select({ version: plans.version })
    .from(plans)
    .innerJoin(planMembers, isMember(plans.id, userId))
    .where(eq(plans.id, id));
  if (!row || row.version <= version) return null;
  return (await loadPlan(db, id, userId))?.plan ?? null;
}

export async function listPlans(db: Db, userId: string): Promise<Plan[]> {
  const rows = await db
    .select({ plan: plans })
    .from(plans)
    .innerJoin(planMembers, isMember(plans.id, userId));
  const byPlan = await activitiesByPlan(
    db,
    rows.map((r) => r.plan.id)
  );
  return rows.map(({ plan }) => toPlan(plan, byPlan.get(plan.id) ?? []));
}

export async function countOwnedPlans(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(planMembers)
    .where(and(eq(planMembers.userId, userId), eq(planMembers.role, "owner")));
  return row.n;
}

export async function createPlan(
  db: Db,
  fields: Pick<Plan, "name" | "startDate" | "weekCount">,
  userId: string
): Promise<Plan> {
  return db.transaction(async (tx) => {
    // Locks the user's row until the plan is created, so two creates at once can't both get under the cap
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    if ((await countOwnedPlans(tx, userId)) >= maxPlansPerUser()) {
      throw new PlanLimitError(maxPlansPerUser());
    }
    const [row] = await tx
      .insert(plans)
      .values({ id: crypto.randomUUID(), ...fields })
      .returning();
    await tx.insert(planMembers).values({ planId: row.id, userId, role: "owner" });
    return toPlan(row, []);
  });
}

// Deletes the plans you own and then your user, which cascades to sessions, linked accounts and memberships.
// Returns how many plans were deleted.
export async function deleteAccount(db: Db, userId: string): Promise<number> {
  return db.transaction(async (tx) => {
    const owned = tx
      .select({ planId: planMembers.planId })
      .from(planMembers)
      .where(and(eq(planMembers.userId, userId), eq(planMembers.role, "owner")));
    const deletedPlans = await tx.delete(plans).where(inArray(plans.id, owned)).returning({ id: plans.id });
    await tx.delete(user).where(eq(user.id, userId));
    return deletedPlans.length;
  });
}

// Only the owner can delete a plan; its activities and memberships go with it (cascade).
export async function deletePlan(db: Db, planId: string, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const role = await roleIn(tx, planId, userId);
    if (!role) throw new PlanNotFoundError(planId);
    if (!can(role, "delete")) throw new PlanForbiddenError(planId);
    await tx.delete(plans).where(eq(plans.id, planId));
  });
}

// Saves only if you can edit the plan and it's still at plan.version; returns the new version.
export async function savePlan(db: Db, plan: Plan, userId: string): Promise<number> {
  return db.transaction(async (tx) => {
    const role = await roleIn(tx, plan.id, userId);
    if (!role) throw new PlanNotFoundError(plan.id);
    if (!can(role, "edit")) throw new PlanForbiddenError(plan.id);

    const updated = await tx
      .update(plans)
      .set({
        name: plan.name,
        startDate: plan.startDate,
        weekCount: plan.weekCount,
        priorWeeklyDistances: plan.priorWeeklyDistances,
        priorLongestRun: plan.priorLongestRun,
        blockStarts: plan.blockStarts,
        version: sql`${plans.version} + 1`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(plans.id, plan.id), eq(plans.version, plan.version)))
      .returning({ version: plans.version });
    if (updated.length === 0) throw new PlanConflictError(plan.id);

    await tx.delete(activities).where(eq(activities.planId, plan.id));
    if (plan.activities.length > 0) {
      await tx.insert(activities).values(plan.activities.map((a, i) => toActivityRow(plan.id, a, i)));
    }
    return updated[0].version;
  });
}

// Inserts a plan with its existing ID (used to import plan files). Returns false if it already exists.
export async function importPlan(db: Db, plan: Omit<Plan, "version">): Promise<boolean> {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(plans)
      .values({
        id: plan.id,
        name: plan.name,
        startDate: plan.startDate,
        weekCount: plan.weekCount,
        priorWeeklyDistances: plan.priorWeeklyDistances,
        priorLongestRun: plan.priorLongestRun,
        blockStarts: plan.blockStarts,
      })
      .onConflictDoNothing()
      .returning({ id: plans.id });
    if (inserted.length === 0) return false;
    if (plan.activities.length > 0) {
      await tx.insert(activities).values(plan.activities.map((a, i) => toActivityRow(plan.id, a, i)));
    }
    return true;
  });
}

// Gives plans with no members (e.g. freshly imported ones) to a user as owner. Returns the claimed IDs.
export async function claimUnownedPlans(db: Db, userId: string, planIds?: string[]): Promise<string[]> {
  return db.transaction(async (tx) => {
    const unowned = await tx
      .select({ id: plans.id })
      .from(plans)
      .leftJoin(planMembers, eq(planMembers.planId, plans.id))
      .where(and(isNull(planMembers.planId), planIds ? inArray(plans.id, planIds) : undefined));
    if (unowned.length === 0) return [];
    await tx
      .insert(planMembers)
      .values(unowned.map(({ id }) => ({ planId: id, userId, role: "owner" as const })));
    return unowned.map(({ id }) => id);
  });
}

export async function findUserIdByEmail(db: Db, email: string): Promise<string | null> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(sql`lower(${user.email})`, email.toLowerCase()));
  return row?.id ?? null;
}
