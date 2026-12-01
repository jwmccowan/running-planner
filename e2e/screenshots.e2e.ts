import type { Page } from "@playwright/test";
import { accountMenuButton, day, dialog, expect, header, run, test, week, type TestUser } from "./support/fixtures";

// Baselines are Linux renders from CI (fonts differ elsewhere). On a PR, CI commits
// the screenshots that changed to the branch, to review before merging. See the README.
test.skip(process.platform !== "linux", "Screenshot baselines are Linux-only; CI runs these");

test.use({ timezoneId: "UTC", locale: "en-US" });

// Wednesday of the plan's second week, so the home page shows it as current
const FROZEN_NOW = new Date("2026-12-16T10:00:00Z");

// Test users' emails are random, so the account menu button is masked
const masked = (page: Page) => ({ mask: [accountMenuButton(page)] });

async function seedTrainingPlan(seedPlan: (owner: TestUser, plan?: object) => Promise<{ id: string }>, me: TestUser) {
  return seedPlan(me, {
    name: "Winter build",
    startDate: "2026-12-07",
    weekCount: 4,
    priorWeeklyDistances: [28, 30, 32],
    blockStarts: ["2026-12-21"],
    activities: [
      run("w1-tue", "2026-12-08", 6, { status: "completed" }),
      run("w1-thu", "2026-12-10", 10, { name: "Tempo", runType: "workout", intenseDistance: 5, status: "completed" }),
      { id: "w1-gym", name: "Gym", date: "2026-12-10", distance: 0, intenseDistance: 0, type: "gym" },
      run("w1-sat", "2026-12-12", 5, { name: "Parkrun", runType: "race", intenseDistance: 5, status: "missed" }),
      run("w1-sun", "2026-12-13", 16, { name: "Long run", runType: "long" }),
      run("w2-tue", "2026-12-15", 8),
      run("w2-thu", "2026-12-17", 12, { name: "Intervals", runType: "workout", intenseDistance: 6 }),
      run("w2-sun", "2026-12-20", 18, { name: "Long run", runType: "long" }),
      run("w3-wed", "2026-12-23", 7),
      run("w3-sun", "2026-12-27", 14, { name: "Long run", runType: "long" }),
    ],
  });
}

test("sign-in", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page).toHaveScreenshot("sign-in.png");
});

test("home", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  await page.clock.setFixedTime(FROZEN_NOW);
  await seedTrainingPlan(seedPlan, me);
  await seedPlan(me, { name: "Spring marathon", startDate: "2027-02-01", weekCount: 16 });
  await seedPlan(me, { name: "Autumn base", startDate: "2026-08-03", weekCount: 8, activities: [run("a", "2026-08-04", 21.5)] });

  await page.goto("/");
  await expect(page.getByRole("listitem").first()).toContainText("Now");
  await expect(page).toHaveScreenshot("home.png", masked(page));
});

test("plan, desktop, with a week expanded", async ({ page, signIn, seedPlan }) => {
  const plan = await seedTrainingPlan(seedPlan, await signIn());
  await page.goto(`/plans/${plan.id}`);
  await week(page, "2026-12-14").locator("> div").first().click();
  await expect(page).toHaveScreenshot("plan-desktop.png", { fullPage: true, ...masked(page) });
});

test("day editor", async ({ page, signIn, seedPlan }) => {
  const plan = await seedTrainingPlan(seedPlan, await signIn());
  await page.goto(`/plans/${plan.id}`);
  await day(page, "2026-12-10").click();
  await expect(dialog(page)).toBeVisible();
  await expect(page).toHaveScreenshot("day-editor.png", masked(page));
});

test("plan settings, warning about deleted activities", async ({ page, signIn, seedPlan }) => {
  const plan = await seedTrainingPlan(seedPlan, await signIn());
  await page.goto(`/plans/${plan.id}`);
  await header(page).getByRole("button", { name: "Plan settings" }).click();
  await dialog(page).getByLabel("Weeks").fill("2");
  await expect(dialog(page).getByRole("button", { name: /Save and delete/ })).toBeVisible();
  await expect(page).toHaveScreenshot("plan-settings.png", masked(page));
});

test("prior weeks", async ({ page, signIn, seedPlan }) => {
  const plan = await seedTrainingPlan(seedPlan, await signIn());
  await page.goto(`/plans/${plan.id}`);
  await header(page).getByRole("button", { name: "Prior weeks" }).click();
  await expect(dialog(page)).toBeVisible();
  await expect(page).toHaveScreenshot("prior-weeks.png", masked(page));
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("plan, phone, with a week expanded", async ({ page, signIn, seedPlan }) => {
    const plan = await seedTrainingPlan(seedPlan, await signIn());
    await page.goto(`/plans/${plan.id}`);
    await page.locator('[data-mobile-week="2026-12-14"] button[aria-expanded]').click();
    await expect(page).toHaveScreenshot("plan-phone.png", { fullPage: true });
  });
});
