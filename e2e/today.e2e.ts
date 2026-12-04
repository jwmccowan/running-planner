import type { Page } from "@playwright/test";
import { expect, run, stat, test, week } from "./support/fixtures";

const chart = (page: Page) => page.locator("[data-load-chart]");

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

    const card = page.locator("[data-this-week]");
    await expect(card).toContainText("This week");
    await expect(card).toContainText("Week 2 of 8 · Winter build");
    await expect(card).toContainText("7 of 28 km");
    await expect(card).toContainText("Today: Easy 6 km");
    await expect(card).toHaveAttribute("href", `/plans/${plan.id}`);
    // the plan is still in the list too
    await expect(page.getByRole("listitem")).toHaveCount(1);
  });

  test("with nothing on today, home shows the next run", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    await seedPlan(me, { activities: [run("sat", "2026-12-19", 5, { runType: "race", name: "Parkrun", intenseDistance: 5 })] });
    await page.goto("/");
    await expect(page.locator("[data-this-week]")).toContainText("Next: Sat 19 · Parkrun 5 km");
  });

  test("marks today and opens at the current week", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    // Long enough for the page to scroll to week 2
    const plan = await seedPlan(me, { weekCount: 20, activities: [run("thu", "2026-12-17", 8)] });
    await page.goto(`/plans/${plan.id}`);

    const current = page.locator("[data-current-week]:visible");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("data-week-start", "2026-12-14");
    await expect(current).toContainText("This week");
    await expect(stat(current, "chronic")).toBeVisible(); // expanded

    const today = page.locator('[aria-current="date"]:visible');
    await expect(today).toHaveCount(1);
    await expect(today).toHaveAttribute("data-date", "2026-12-17");
    await expect(today).toContainText("Today");

    // Scrolled to the week, just below the sticky header and weekday band
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(week(page, "2026-12-14")).toBeInViewport();
    const weekTop = (await week(page, "2026-12-14").boundingBox())!.y;
    const bandBottom = await page.locator("[data-weekdays]").evaluate((el) => el.getBoundingClientRect().bottom);
    expect(weekTop).toBeGreaterThanOrEqual(bandBottom - 1);
    expect(weekTop).toBeLessThan(bandBottom + 40);
    await expect(stat(week(page, "2026-12-07"), "chronic")).toHaveCount(0);
  });

  test("in its first week, expands it without scrolling past the chart", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { startDate: "2026-12-14" });
    await page.goto(`/plans/${plan.id}`);

    await expect(stat(week(page, "2026-12-14"), "chronic")).toBeVisible();
    await expect(week(page, "2026-12-14")).toContainText("This week");
    await expect(chart(page)).toBeInViewport();
    await expect(chart(page).locator("[data-chart-this-week]")).toHaveCount(1);
    await expect(page.locator('[data-chart-week="2026-12-14"] [data-chart-this-week]')).toHaveCount(1);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("marks the current week and today's day", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, { weekCount: 6 });
      await page.goto(`/plans/${plan.id}`);

      const card = page.locator('[data-mobile-week="2026-12-14"]');
      await expect(card).toHaveAttribute("data-current-week", "true");
      await expect(card).toContainText("This week");
      await expect(card).toBeInViewport();
      await expect(card.locator('[aria-current="date"]')).toHaveAttribute("data-mobile-date", "2026-12-17");
    });
  });
});

test("a plan that hasn't started opens at the top with nothing marked", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me); // starts 2026-12-07; the tests' date is 2026-11-30
  await page.goto(`/plans/${plan.id}`);

  await expect(chart(page)).toBeInViewport();
  await expect(page.locator("[data-current-week]")).toHaveCount(0);
  await expect(page.locator('[aria-current="date"]')).toHaveCount(0);
});
