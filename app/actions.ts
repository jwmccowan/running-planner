"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Plan } from "@/lib/types";
import { getDb } from "@/lib/db";
import { headers } from "next/headers";
import { DELETE_ACCOUNT_CONFIRMATION } from "@/lib/account";
import { auth } from "@/lib/auth";
import { disconnectApp } from "@/lib/connected-apps";
import {
  createPlan,
  deleteAccount,
  deletePlan,
  loadPlanIfNewer,
  PlanConflictError,
  PlanForbiddenError,
  savePlan,
} from "@/lib/plan-store";
import { planSchema, planSettingsSchema } from "@/lib/plan-schema";
import { planProblems, planSettingsProblems } from "@/lib/plan-validation";
import { z } from "zod";
import { requireUser } from "@/lib/session";

// forbidden: you're a member who can't edit the plan (a viewer), e.g. because your role changed while it was open
export type SavePlanResult = { ok: true; version: number } | { ok: false; reason: "conflict" | "forbidden" };

// A server action's arguments arrive as the browser sent them, whatever their types say, so each one
// checks their shape (plan-schema) before the plan's rules (plan-validation)
export async function savePlanAction(input: Plan): Promise<SavePlanResult> {
  const user = await requireUser();
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid plan: ${z.prettifyError(parsed.error)}`);
  const plan = parsed.data;
  const problems = planProblems(plan);
  if (problems.length > 0) throw new Error(`Invalid plan: ${problems.join("; ")}`);
  try {
    const version = await savePlan(getDb(), plan, user.id);
    // Browser Back reuses a page's last render: without this it would show the plan from before
    // the save, at its old version, and its next save would be a conflict
    revalidatePath(`/plans/${plan.id}`, "layout");
    return { ok: true, version };
  } catch (error) {
    if (error instanceof PlanConflictError) return { ok: false, reason: "conflict" };
    if (error instanceof PlanForbiddenError) return { ok: false, reason: "forbidden" };
    throw error;
  }
}

// The plan if it was saved elsewhere since `version`, for a tab coming back into view
export async function loadNewerPlanAction(planId: string, version: number): Promise<Plan | null> {
  const user = await requireUser();
  return loadPlanIfNewer(getDb(), planId, user.id, version);
}

export async function createPlanAction(
  input: Pick<Plan, "name" | "startDate" | "weekCount">
): Promise<void> {
  const user = await requireUser();
  const parsed = planSettingsSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid plan: ${z.prettifyError(parsed.error)}`);
  const fields = parsed.data;
  const name = fields.name.trim();
  const problems = planSettingsProblems({ ...fields, name });
  if (problems.length > 0) throw new Error(`Invalid plan: ${problems.join("; ")}`);
  const plan = await createPlan(getDb(), { ...fields, name }, user.id);
  redirect(`/plans/${plan.id}`);
}

export async function deletePlanAction(planId: string): Promise<void> {
  const user = await requireUser();
  await deletePlan(getDb(), planId, user.id);
  redirect("/");
}

export async function deleteAccountAction(confirmation: string): Promise<void> {
  const user = await requireUser();
  if (confirmation.trim().toLowerCase() !== DELETE_ACCOUNT_CONFIRMATION) {
    throw new Error(`Type "${DELETE_ACCOUNT_CONFIRMATION}" to confirm`);
  }
  // Delete first, so a failed delete leaves you signed in with your account as it was. Deleting the user
  // deletes its sessions too; signing out then clears the session cookie
  await deleteAccount(getDb(), user.id);
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in?deleted=1");
}

// Allow or deny an app (e.g. Claude) access to your plans; Better Auth sends you back to the app
export async function oauthConsentAction(oauthQuery: string, accept: boolean): Promise<void> {
  await requireUser();
  const { url } = await auth.api.oauth2Consent({
    body: { accept, oauth_query: oauthQuery },
    headers: await headers(),
  });
  redirect(url);
}

export async function disconnectAppAction(clientId: string): Promise<void> {
  const user = await requireUser();
  await disconnectApp(getDb(), user.id, clientId);
  revalidatePath("/account");
}
