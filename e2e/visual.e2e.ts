import type { Page } from "@playwright/test";
import { dialog, expect, run, test, week } from "./support/fixtures";

const frozenTime = new Date("2026-12-09T12:00:00Z");

async function freezeAndMask(page: Page) {
  await page.clock.install({ time: frozenTime });
}

test.describe("visual baselines", () => {
  test("home", async ({ page, signIn, seedPlan }) => {
    await freezeAndMask(page);
    const me = await signIn("visual.user@example.com");
    await seedPlan(me, {
      name: "Base build",
      weekCount: 3,
      activities: [run("easy", "2026-12-08", 6)],
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Base build" })).toBeVisible();
    await expect(page).toHaveScreenshot("home.png", { maxDiffPixelRatio: 0.01 });
  });

  test("plan desktop", async ({ page, signIn, seedPlan }) => {
    await freezeAndMask(page);
    const me = await signIn("visual.user@example.com");
    const plan = await seedPlan(me, {
      name: "Base build",
      weekCount: 3,
      activities: [
        run("easy", "2026-12-08", 6),
        run("long", "2026-12-13", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto(`/plans/${plan.id}`);
    await week(page, "2026-12-07").getByRole("button").first().click();
    await expect(page.locator("[data-week-start]").first()).toBeVisible();
    await expect(page).toHaveScreenshot("plan-desktop.png", { maxDiffPixelRatio: 0.01 });
  });

  test("plan phone", async ({ page, signIn, seedPlan }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await freezeAndMask(page);
    const me = await signIn("visual.user@example.com");
    const plan = await seedPlan(me, {
      name: "Base build",
      weekCount: 3,
      activities: [
        run("easy", "2026-12-08", 6),
        run("long", "2026-12-13", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto(`/plans/${plan.id}`);
    await page.locator('[data-mobile-week="2026-12-07"]').getByRole("button", { name: "Dec 7 – Dec 13" }).click();
    await expect(page.locator('[data-mobile-week="2026-12-07"]')).toContainText("Chronic distance");
    await expect(page).toHaveScreenshot("plan-phone.png", { maxDiffPixelRatio: 0.01 });
  });

  test("day editor", async ({ page, signIn, seedPlan }) => {
    await freezeAndMask(page);
    const me = await signIn("visual.user@example.com");
    const plan = await seedPlan(me, { name: "Base build", activities: [run("easy", "2026-12-08", 6)] });
    await page.goto(`/plans/${plan.id}`);
    await week(page, "2026-12-07").getByText("Easy run").click();
    await expect(dialog(page).getByRole("heading")).toBeVisible();
    await expect(dialog(page)).toHaveScreenshot("day-editor.png", { maxDiffPixelRatio: 0.01 });
  });

  test("plan settings and prior weeks", async ({ page, signIn, seedPlan }) => {
    await freezeAndMask(page);
    const me = await signIn("visual.user@example.com");
    const plan = await seedPlan(me, { name: "Base build", activities: [run("easy", "2026-12-08", 6)] });
    await page.goto(`/plans/${plan.id}`);
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Plan settings" }).click();
    await expect(dialog(page).getByRole("heading", { name: "Plan settings" })).toBeVisible();
    await expect(dialog(page)).toHaveScreenshot("plan-settings.png", { maxDiffPixelRatio: 0.01 });
  });

  test("sign in", async ({ page }) => {
    await freezeAndMask(page);
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    await expect(page).toHaveScreenshot("sign-in.png", { maxDiffPixelRatio: 0.01 });
  });
});
