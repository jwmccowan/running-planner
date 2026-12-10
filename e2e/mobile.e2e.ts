import { accountMenuButton, dialog, expect, phoneSheet, run, stat, waitForSave, test, type TestUser } from "./support/fixtures";
import type { Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const mobileWeek = (page: Page, startDate: string) => page.locator(`[data-mobile-week="${startDate}"]`);

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}

async function seedWeek(seedPlan: (owner: TestUser, plan?: object) => Promise<{ id: string }>, me: TestUser) {
  return seedPlan(me, {
    name: "Phone plan",
    weekCount: 3,
    activities: [run("easy", "2026-12-08", 6), run("long", "2026-12-13", 14, { runType: "long", name: "Long run" })],
  });
}

test("pages fit the screen with no sideways scrolling", async ({ page, signIn, seedPlan }) => {
  const me = await signIn(`someone.with.a.rather.long.email.address.${crypto.randomUUID().slice(0, 8)}@example.com`);
  const plan = await seedWeek(seedPlan, me);

  await page.goto("/");
  await expectNoSidewaysScroll(page);
  await accountMenuButton(page).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeInViewport();

  for (const tab of ["", "/today", "/insights"]) {
    await page.goto(`/plans/${plan.id}${tab}`);
    await expectNoSidewaysScroll(page);
  }
  await page.goto(`/plans/${plan.id}`);
  await expect(page.locator("[data-week-start]").first()).toBeHidden();
  await expect(mobileWeek(page, "2026-12-07")).toBeVisible();

  // a week opens as a sheet over the tab; a run in it opens its day
  await mobileWeek(page, "2026-12-07").click();
  await expect(phoneSheet(page)).toBeVisible();
  await phoneSheet(page).getByRole("button", { name: /^Easy, 6 km\. Edit day$/ }).click();
  await expect(dialog(page).getByRole("button", { name: "Save" })).toBeInViewport();
  await expectNoSidewaysScroll(page);
});

test("the week sheet closes with Close, Escape or Back, back to the tab", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);

  await mobileWeek(page, "2026-12-14").click();
  await expect(page).toHaveURL(/\?week=2$/);
  await expect(phoneSheet(page)).toHaveAccessibleName("Week 2, Dec 14 – Dec 20");
  await phoneSheet(page).getByRole("button", { name: "Close" }).click();
  await expect(phoneSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));

  await mobileWeek(page, "2026-12-14").click();
  await page.keyboard.press("Escape");
  await expect(phoneSheet(page)).toHaveCount(0);

  await mobileWeek(page, "2026-12-14").click();
  await page.goBack();
  await expect(phoneSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));

  // a link to a week opens its sheet; closing it leaves the tab
  await page.goto(`/plans/${plan.id}/insights?week=1`);
  await expect(phoneSheet(page)).toHaveAccessibleName("Week 1, Dec 7 – Dec 13");
  await phoneSheet(page).getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}/insights$`));
});

test("closing a week opened by a link from its sheet stays on the link's tab, and Back still closes back", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);

  // week 1's long run is a big step, with a link to its chart in Insights
  await mobileWeek(page, "2026-12-07").click();
  await phoneSheet(page).locator('[data-big-step="long"]').getByRole("link", { name: "Why?" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}/insights\\?week=1#long-run$`));
  await expect(phoneSheet(page)).toHaveAccessibleName("Week 1, Dec 7 – Dec 13");

  await phoneSheet(page).getByRole("button", { name: "Close" }).click();
  await expect(phoneSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}/insights$`));

  // Back goes to the sheet the link was followed from, which still closes back to Plan
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}\\?week=1$`));
  await phoneSheet(page).getByRole("button", { name: "Close" }).click();
  await expect(phoneSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));
});

test("form fields are at least 16px so iOS doesn't zoom in when they're focused", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  const fieldSizes = () =>
    dialog(page)
      .locator("input, select, textarea")
      .evaluateAll((fields) => fields.map((f) => parseFloat(getComputedStyle(f).fontSize)));

  await page.goto(`/plans/${plan.id}?day=2026-12-08`);
  expect(Math.min(...(await fieldSizes()))).toBeGreaterThanOrEqual(16);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await phoneSheet(page).getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Plan settings" }).click();
  expect(Math.min(...(await fieldSizes()))).toBeGreaterThanOrEqual(16);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Prior weeks", exact: true }).click();
  expect(Math.min(...(await fieldSizes()))).toBeGreaterThanOrEqual(16);
});

test("the day editor's remove button stays inside its activity box", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}?day=2026-12-08`);

  const remove = dialog(page).getByRole("button", { name: "Remove activity" });
  const box = await remove.locator("xpath=ancestor::div[@data-activity-draft][1]").boundingBox();
  const button = await remove.boundingBox();
  expect(button && box && button.x + button.width <= box.x + box.width).toBe(true);
  await expect(remove).toBeInViewport();
});

test("week cards list activities; the week sheet edits them and goes back to the week", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);

  const firstWeek = mobileWeek(page, "2026-12-07");
  await expect(firstWeek).toContainText("Dec 7 – Dec 13");
  await expect(firstWeek).toContainText("20 km");
  await expect(firstWeek).toContainText("Tue");
  await expect(firstWeek).toContainText("Sun");
  // the long run is a big step on the week before (+133%)
  await expect(firstWeek.locator('[data-step="alert"]')).toHaveCount(1);

  await firstWeek.click();
  await phoneSheet(page).getByRole("button", { name: /^Long run, 14 km\. Edit day$/ }).click();
  await expect(page).toHaveURL(/\?day=2026-12-13$/);
  await expect(dialog(page).getByRole("heading")).toHaveText("Sunday, December 13, 2026");
  await dialog(page).locator("input[type=number]").first().fill("16");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  // back to the week, which follows the edit
  await expect(page).toHaveURL(/\?week=1$/);
  await expect(stat(phoneSheet(page), "ran")).toContainText("22 km");

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities.find((a) => a.id === "long")).toMatchObject({ distance: 16 });
});

test("week cards show what was run, then the plan, for a run that went differently", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const ran = run("easy", "2026-12-08", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } });
  const plan = await seedPlan(me, { weekCount: 3, activities: [ran] });
  await page.goto(`/plans/${plan.id}`);
  const row = mobileWeek(page, "2026-12-07");
  await expect(row.locator("span[aria-hidden=true]", { hasText: "/" })).toHaveText("7 / 8 km");
  await expect(row.locator(".sr-only")).toHaveText("7 km, 8 km planned");
});

test("week cards show an activity's notes under its name", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 3, activities: [run("easy", "2026-12-08", 6, { notes: "Calf tight, kept it slow" })] });
  await page.goto(`/plans/${plan.id}`);
  await expect(mobileWeek(page, "2026-12-07").locator("[data-activity-notes]")).toHaveText("Calf tight, kept it slow");
  await expectNoSidewaysScroll(page);
});

test("the week sheet's day strip opens empty days, and the status button cycles", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);
  await mobileWeek(page, "2026-12-07").click();

  await phoneSheet(page).locator('[data-sheet-date="2026-12-10"]').click();
  await expect(dialog(page).getByRole("heading")).toHaveText("Thursday, December 10, 2026");
  await dialog(page).getByRole("button", { name: "+ Add activity" }).click();
  await dialog(page).locator("input[type=number]").first().fill("8");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(phoneSheet(page).locator("[data-status]")).toHaveCount(3);

  const status = phoneSheet(page).locator("[data-status]").first();
  await expect(status).toHaveAttribute("data-status", "planned");
  await status.click();
  await expect(status).toHaveAttribute("data-status", "completed");
  await status.click();
  await expect(status).toHaveAttribute("data-status", "missed");

  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities.find((a) => a.id === "easy")?.status).toBe("missed");
  expect(saved.activities.some((a) => a.date === "2026-12-10")).toBe(true);
});

test("the ⋯ menu holds plan settings, prior weeks and block editing on phones too", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);

  await expect(page.getByRole("button", { name: "Plan settings" })).toBeHidden();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Plan settings" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Plan settings" })).toBeVisible();
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Edit blocks" }).click();
  await expect(page.getByRole("button", { name: "+ block" })).toHaveCount(2);
});

test("week 1's sheet has the four figures and the prior weeks prompt", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedWeek(seedPlan, me);
  await page.goto(`/plans/${plan.id}`);
  await mobileWeek(page, "2026-12-07").click();

  await expect(stat(phoneSheet(page), "ran")).toHaveText("Planned20 km");
  await expect(stat(phoneSheet(page), "acute")).toContainText("—");
  await expect(stat(phoneSheet(page), "easy")).toHaveText("Easy100%target 80%, met");
  await expect(stat(phoneSheet(page), "longest")).toContainText("14 km");

  await phoneSheet(page).getByRole("button", { name: "Add prior weeks" }).click();
  await expect(dialog(page).getByRole("heading", { name: "Prior weeks" })).toBeVisible();
});

test("tapping a week in the load chart opens its sheet", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 40,
    activities: [run("a", "2026-12-08", 10), run("b", "2026-12-15", 12), run("c", "2026-12-20", 16)],
  });
  await page.goto(`/plans/${plan.id}`);
  await expectNoSidewaysScroll(page);

  await page.locator('[data-load-chart] [data-chart-week="2"]').tap();
  await expect(phoneSheet(page)).toHaveAccessibleName("Week 2, Dec 14 – Dec 20");
  await expect(stat(phoneSheet(page), "ran")).toContainText("28 km");
});

test.describe("a long plan under way", () => {
  // Week 20 of a plan starting 2026-12-07
  test.use({ today: "2027-04-21" });

  test("the chart's weeks are wide enough to tap, and it opens scrolled to this week", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { weekCount: 40, activities: [run("a", "2027-04-20", 10)] });
    await page.goto(`/plans/${plan.id}`);
    await expectNoSidewaysScroll(page);

    const scroller = page.locator("[data-load-chart] [data-chart-scroller]");
    const column = page.locator('[data-load-chart] [data-chart-week="20"]');
    expect((await column.boundingBox())!.width).toBeGreaterThanOrEqual(24);
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    // this week's column sits inside the chart's visible width (the page itself scrolls down to the week)
    const box = (await column.boundingBox())!;
    const area = (await scroller.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(area.x);
    expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width);
  });
});
