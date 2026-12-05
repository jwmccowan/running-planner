import type { Page } from "@playwright/test";
import { expect, phoneSheet, run, sheet, stat, test, waitForSave, week } from "./support/fixtures";

const chart = (page: Page) => page.locator("[data-load-chart]");
const card = (page: Page, name: string) => page.locator(`[data-today-card="${name}"]:visible`);

test.describe("a plan that's under way", () => {
  // Thursday of week 2 of a plan starting 2026-12-07
  test.use({ today: "2026-12-17" });

  test("home leads with this week: what's been run and what's on today, or next", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      name: "Winter build",
      weekCount: 8,
      activities: [
        run("tue", "2026-12-15", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } }),
        run("thu", "2026-12-17", 6),
        run("sun", "2026-12-20", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto("/");

    const thisWeek = page.locator("[data-this-week]");
    await expect(thisWeek).toContainText("This week");
    await expect(thisWeek).toContainText("Week 2 of 8 · Winter build");
    await expect(thisWeek).toContainText("7 of 28 km");
    await expect(thisWeek).toContainText("Today: Easy 6 km");
    // a plan under way opens at Today, from the card and from the list
    await expect(thisWeek).toHaveAttribute("href", `/plans/${plan.id}/today`);
    await expect(page.getByRole("listitem").getByRole("link")).toHaveAttribute("href", `/plans/${plan.id}/today`);
  });

  test("with nothing on today, home shows the next run", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    await seedPlan(me, { activities: [run("sat", "2026-12-19", 5, { runType: "race", name: "Parkrun", intenseDistance: 5 })] });
    await page.goto("/");
    await expect(page.locator("[data-this-week]")).toContainText("Next: Sat 19 · Parkrun 5 km");
  });

  test("Today logs today's run and catches up on the oldest one not logged", async ({ page, signIn, seedPlan, dbPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      weekCount: 8,
      activities: [
        run("tue", "2026-12-15", 8),
        { id: "gym", name: "Gym", date: "2026-12-16", distance: 0, intenseDistance: 0, type: "gym" },
        run("thu", "2026-12-17", 6),
        run("sun", "2026-12-20", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto(`/plans/${plan.id}/today`);

    await expect(page.getByRole("heading", { name: "Thursday, Dec 17" })).toBeVisible();
    await expect(page.getByText("Week 2 of 8")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");

    // Today's run: Done, then what it is and a way to change it
    await expect(card(page, "today")).toContainText("Thu, Dec 17");
    await expect(card(page, "today")).toContainText("Easy6 km");
    await card(page, "today").getByRole("button", { name: "Easy, Thu, Dec 17: mark done" }).click();
    await expect(card(page, "today")).toContainText("Done ✓");

    // The oldest run before today that isn't logged, then the next
    await expect(card(page, "not-logged")).toContainText("Tue, Dec 15");
    await expect(card(page, "not-logged")).toContainText("1 more before today");
    await card(page, "not-logged").getByRole("button", { name: "Easy, Tue, Dec 15: mark missed" }).click();
    await expect(card(page, "not-logged")).toContainText("Wed, Dec 16");
    await card(page, "not-logged").getByRole("button", { name: "Gym, Wed, Dec 16: mark done" }).click();
    await expect(card(page, "not-logged")).toContainText("Everything before today is logged.");
    await expect(card(page, "next")).toContainText("Sun, Dec 20");

    // On a laptop this week's sheet sits beside it, and follows the logging
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(stat(sheet(page), "ran")).toContainText("Ran6 kmof 28 km planned");

    await waitForSave(page);
    const saved = await dbPlan(plan.id, me);
    expect(Object.fromEntries(saved.activities.map((a) => [a.id, a.status]))).toEqual({
      tue: "missed",
      gym: "completed",
      thu: "completed",
      sun: undefined,
    });
  });

  test("the Plan tab marks today and the current week, and opens at it", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { weekCount: 20, activities: [run("thu", "2026-12-17", 8)] });
    await page.goto(`/plans/${plan.id}`);

    const current = page.locator("[data-current-week]:visible");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("data-week-start", "2026-12-14");
    await expect(current).toContainText("This week");
    await expect(current).toBeInViewport();
    // this week is open beside the calendar
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(sheet(page)).toContainText("This week");

    const today = page.locator('[data-calendar] [aria-current="date"]');
    await expect(today).toHaveCount(1);
    await expect(today).toHaveAttribute("data-date", "2026-12-17");
    await expect(chart(page).locator("[data-chart-this-week]")).toHaveCount(1);
  });

  test("in its first week, the chart stays in view", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { startDate: "2026-12-14" });
    await page.goto(`/plans/${plan.id}`);

    await expect(week(page, "2026-12-14")).toContainText("This week");
    await expect(chart(page)).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("Today shows this week as a card, which opens the week", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, {
        weekCount: 6,
        priorWeeklyDistances: [20, 20, 20, 20],
        activities: [run("thu", "2026-12-17", 6), run("sun", "2026-12-20", 12, { runType: "long", name: "Long run" })],
      });
      await page.goto(`/plans/${plan.id}/today`);

      await expect(card(page, "this-week")).toContainText("This week · Dec 14 – Dec 20");
      await expect(card(page, "this-week")).toContainText("0 kmran of 18 km planned");
      await expect(card(page, "this-week").getByRole("listitem", { name: "Thu: Easy, 6 km" })).toBeVisible();
      await card(page, "this-week").getByRole("button", { name: "Open week" }).click();
      await expect(phoneSheet(page)).toBeVisible();
      await expect(page).toHaveURL(/\/today\?week=2$/);
    });

    test("the Plan tab marks the current week and today's run", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, { weekCount: 6, activities: [run("thu", "2026-12-17", 6)] });
      await page.goto(`/plans/${plan.id}`);

      const thisWeek = page.locator('[data-mobile-week="2026-12-14"]');
      await expect(thisWeek).toHaveAttribute("data-current-week", "true");
      await expect(thisWeek).toContainText("This week");
      await expect(thisWeek).toContainText("Today");
      await expect(thisWeek).toBeInViewport();
    });
  });
});

test("a plan that hasn't started opens at the top with nothing marked, and Today says when it starts", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me); // starts 2026-12-07; the tests' date is 2026-11-30
  await page.goto(`/plans/${plan.id}`);

  await expect(chart(page)).toBeInViewport();
  await expect(page.locator("[data-current-week]")).toHaveCount(0);
  await expect(page.locator('[aria-current="date"]')).toHaveCount(0);

  await page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" }).click();
  await expect(page.getByText("The plan starts Mon, Dec 7, 2026, in 7 days")).toBeVisible();
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
});
