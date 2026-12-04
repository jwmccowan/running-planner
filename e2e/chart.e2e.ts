import type { Page } from "@playwright/test";
import { day, dialog, expect, header, run, stat, test, week } from "./support/fixtures";

const chart = (page: Page) => page.locator("[data-load-chart]");
const column = (page: Page, startDate: string) => page.locator(`[data-chart-week="${startDate}"]`);
const details = (page: Page) => chart(page).locator("[data-chart-details]");

// A row is clear of the sticky header once its top is below the weekday band
async function expectClearOfHeader(page: Page, startDate: string) {
  await expect(week(page, startDate)).toBeInViewport();
  await expect
    .poll(async () => {
      const rowTop = (await week(page, startDate).boundingBox())?.y ?? -1;
      const bandBottom = await page.locator("[data-weekdays]").evaluate((el) => el.getBoundingClientRect().bottom);
      return rowTop >= bandBottom - 1;
    })
    .toBe(true);
}

test("the load chart shows each week's load and follows edits, undo and redo", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 8,
    priorWeeklyDistances: [20, 20],
    priorLongestRun: 10,
    blockStarts: ["2026-12-28"],
    activities: [
      run("w1-tue", "2026-12-08", 6),
      run("w1-sun", "2026-12-13", 10),
      run("w2-tue", "2026-12-15", 6),
      run("w2-sun", "2026-12-20", 12), // +20% on 10 km
      run("w3-sun", "2026-12-27", 12),
      run("w4-wed", "2027-01-06", 8, { runType: "workout", intenseDistance: 5 }),
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  await expect(chart(page).locator("[data-chart-week]")).toHaveCount(8);
  await expect(chart(page).locator("[data-chart-block]")).toHaveCount(1);
  await expect(column(page, "2026-12-28").locator("[data-chart-block]")).toHaveCount(1);
  await expect(chart(page).locator('[data-chart-long-run="warning"]')).toHaveCount(1);
  await expect(chart(page).locator("[data-chart-intense]")).toHaveCount(1);
  await expect(column(page, "2027-01-04").locator("[data-chart-intense]")).toHaveCount(1);
  await expect(chart(page).locator("[data-chart-this-week]")).toHaveCount(0);

  await column(page, "2026-12-14").hover();
  await expect(details(page)).toContainText("Week 2 · Dec 14 – Dec 20");
  await expect(details(page)).toContainText("Acute 18 km (+13% on last week, -4% on 3-week average)");
  await expect(details(page)).toContainText("Ideal 14.9–24.3 km");
  await expect(details(page)).toContainText("Longest run 12 km (+20%)");

  // the same numbers are in a table for screen readers
  const table = page.getByRole("table", { name: "Weekly load" });
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("18 km");

  await day(page, "2026-12-20").click();
  await dialog(page).locator("input[type=number]").first().fill("11");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await column(page, "2026-12-14").hover();
  await expect(details(page)).toContainText("Acute 17 km");
  await expect(details(page)).toContainText("Longest run 11 km (+10%)");
  await expect(chart(page).locator("[data-chart-long-run]")).toHaveCount(0);

  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(chart(page).locator('[data-chart-long-run="warning"]')).toHaveCount(1);
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("18 km");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await expect(chart(page).locator("[data-chart-long-run]")).toHaveCount(0);
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("17 km");
});

test("clicking a chart week scrolls to it and expands it", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 12, activities: [run("a", "2026-12-08", 10)] });
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto(`/plans/${plan.id}`);

  await column(page, "2027-02-15").click();
  await expectClearOfHeader(page, "2027-02-15");
  await expect(stat(week(page, "2027-02-15"), "chronic")).toBeVisible();

  // from the keyboard: arrows move between weeks, Enter goes to one
  await page.evaluate(() => window.scrollTo(0, 0));
  await column(page, "2026-12-07").focus();
  await page.keyboard.press("ArrowRight");
  await expect(column(page, "2026-12-14")).toBeFocused();
  await expect(details(page)).toContainText("Week 2 · Dec 14 – Dec 20");
  await page.keyboard.press("End");
  await expect(column(page, "2027-02-22")).toBeFocused();
  await page.keyboard.press("Enter");
  await expectClearOfHeader(page, "2027-02-22");
  await expect(stat(week(page, "2027-02-22"), "chronic")).toBeVisible();
});

test("the chart shows what was run against the plan", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 2,
    activities: [
      run("done", "2026-12-08", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } }),
      run("missed", "2026-12-10", 6, { status: "missed" }),
      run("next", "2026-12-15", 10),
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  // Every week with runs has its plan outlined; only the first has anything run
  await expect(chart(page).locator("[data-chart-planned]")).toHaveCount(2);
  await column(page, "2026-12-07").hover();
  await expect(details(page)).toContainText("Acute 7 km");
  await expect(details(page)).toContainText("Ran 7 of 14 km planned");
  await column(page, "2026-12-14").hover();
  await expect(details(page)).not.toContainText("Ran");

  const table = page.getByRole("table", { name: "Weekly load" });
  await expect(table.getByRole("row", { name: /Week 1/ }).getByRole("cell")).toHaveText(["7 km", "—", "14 km", "7 km", "—", "7 km", "—"]);
});
