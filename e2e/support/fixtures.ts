import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils } from "better-auth/plugins";
import { account, planMembers, session, user, verification } from "../../lib/db/schema";
import { importPlan, loadPlan, savePlan } from "../../lib/plan-store";
import type { PlanRole } from "../../lib/roles";
import type { Activity, Plan } from "../../lib/types";
import { testDb } from "./db";
import { e2e } from "./env";

// Test-only auth instance: creates users and session cookies the app under test accepts
const testAuth = betterAuth({
  secret: e2e.authSecret,
  baseURL: e2e.baseURL,
  database: drizzleAdapter(testDb, { provider: "pg", schema: { user, session, account, verification } }),
  plugins: [testUtils()],
});

export type TestUser = { id: string; email: string };

type SeedPlan = Partial<Omit<Plan, "id" | "version">> & { activities?: Activity[] };

type Fixtures = {
  signIn: (email?: string) => Promise<TestUser>;
  seedPlan: (owner: TestUser, plan?: SeedPlan) => Promise<Plan>;
  dbPlan: (planId: string, owner: TestUser) => Promise<Plan>;
  saveFromElsewhere: (planId: string, owner: TestUser, change: Partial<Plan>) => Promise<void>;
  // Gives someone a role in a plan, or changes the one they have
  setMember: (planId: string, member: TestUser, role: PlanRole) => Promise<void>;
};

type Options = {
  // The browser's date (YYYY-MM-DD), or null for the real one. Fixed by default, the week before the seeded
  // plans start, so a plan page doesn't open at "this week" and behave differently as real dates pass
  today: string | null;
};

let emailCounter = 0;

// Fixture callbacks name Playwright's "use" as "provide" so React's hook lint rules don't mistake it for React.use
export const test = base.extend<Fixtures & Options>({
  today: ["2026-11-30", { option: true }],

  page: async ({ page, today }, provide) => {
    // Midday UTC is the same date in almost every time zone
    if (today) await page.clock.setSystemTime(new Date(`${today}T12:00:00Z`));
    await provide(page);
  },

  signIn: async ({ context }, provide, testInfo) => {
    await provide(async (email) => {
      const ctx = (await testAuth.$context).test;
      const address = email ?? `user-${testInfo.testId}-${testInfo.retry}-${++emailCounter}@example.com`;
      const created = await ctx.saveUser(ctx.createUser({ email: address, name: address.split("@")[0], emailVerified: true }));
      const cookies = await ctx.getCookies({ userId: created.id, domain: "localhost" });
      await context.clearCookies();
      await context.addCookies(cookies);
      return { id: created.id, email: address };
    });
  },

  seedPlan: async ({}, provide) => {
    await provide(async (owner, plan = {}) => {
      const seeded = {
        id: crypto.randomUUID(),
        name: "Test plan",
        startDate: "2026-12-07",
        weekCount: 4,
        priorWeeklyDistances: [],
        priorLongestRun: null,
        blockStarts: [],
        activities: [],
        ...plan,
      };
      await importPlan(testDb, seeded);
      await testDb.insert(planMembers).values({ planId: seeded.id, userId: owner.id, role: "owner" });
      return { ...seeded, version: 1 };
    });
  },

  dbPlan: async ({}, provide) => {
    await provide(async (planId, owner) => {
      const plan = (await loadPlan(testDb, planId, owner.id))?.plan;
      if (!plan) throw new Error(`Plan ${planId} not found for ${owner.email}`);
      return plan;
    });
  },

  setMember: async ({}, provide) => {
    await provide(async (planId, member, role) => {
      await testDb
        .insert(planMembers)
        .values({ planId, userId: member.id, role })
        .onConflictDoUpdate({ target: [planMembers.planId, planMembers.userId], set: { role } });
    });
  },

  saveFromElsewhere: async ({}, provide) => {
    await provide(async (planId, owner, change) => {
      const plan = (await loadPlan(testDb, planId, owner.id))?.plan;
      if (!plan) throw new Error(`Plan ${planId} not found`);
      await savePlan(testDb, { ...plan, ...change }, owner.id);
    });
  },
});

export { expect };

export const run = (id: string, date: string, distance: number, extra: Partial<Activity> = {}): Activity =>
  ({ id, name: "Easy run", date, distance, intenseDistance: 0, type: "run", runType: "easy", ...extra }) as Activity;

// Page helpers

// A week's row in the Plan tab's calendar (on a laptop)
export const week = (page: Page, startDate: string) => page.locator(`[data-week-start="${startDate}"]`);
// The week sheet that's showing: the panel beside the calendar or charts on a laptop, the bottom sheet on a phone,
// or inline on Today
export const sheet = (page: Page) => page.locator("[data-week-sheet]:visible");
// Opens a week's sheet from its row in the calendar
export async function openWeek(page: Page, startDate: string) {
  await week(page, startDate).getByRole("button", { name: /Open week/ }).click();
  await expect(page.locator(`[data-week-sheet="${startDate}"]:visible`)).toBeVisible();
}
export const day = (page: Page, date: string) => page.locator(`[data-date="${date}"]`);
// The open dialog (a day editor, Plan settings…), not a phone's week sheet, which is a dialog too
export const dialog = (page: Page) => page.getByRole("dialog").and(page.locator(":not([data-phone-sheet])"));
// A phone's week sheet, over the tab that opened it
export const phoneSheet = (page: Page) => page.locator("dialog[data-phone-sheet]");
// One of a week sheet's four figures: "ran", "acute" (against the last four), "longest" or "easy"
export const stat = (scope: Locator, name: string) => scope.locator(`[data-stat="${name}"]`);
// The plan page header (the row with the plan name) holds Undo, Redo, the dialogs' buttons and Save
export const header = (page: Page) => page.locator("[data-plan-header]");
// Plan settings, Prior weeks and Edit blocks live in the plan header's ⋯ menu
export async function planAction(page: Page, name: string) {
  await header(page).getByRole("button", { name: "More actions" }).click();
  await header(page).getByRole("button", { name, exact: true }).click();
}
export const siteHeader = (page: Page) => page.getByRole("banner");
export const accountMenuButton = (page: Page) => siteHeader(page).getByRole("button");
// "Saved", "Saving…" or "Not saved" in the plan header
export const saveStatus = (page: Page) => header(page).locator("[data-save-status]");

// Saves the plan's edits now, as leaving the page does, instead of waiting out autosave's one-second delay.
// For tests that need the edits saved, not tests of autosave itself
export async function waitForSave(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(saveStatus(page)).toHaveText("Saved");
}

// Waits for autosave to save the edits by itself, a moment after the last one
export async function waitForAutosave(page: Page) {
  await expect(saveStatus(page)).toHaveText("Saved");
}
