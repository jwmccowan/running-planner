import type { Page } from "@playwright/test";
import { day, dialog, expect, header, run, sheet, test, week } from "./support/fixtures";

const chart = (page: Page) => page.locator("[data-load-chart]");
const column = (page: Page, weekNumber: number) => chart(page).locator(`[data-chart-week="${weekNumber}"]`);
const bar = (page: Page, weekNumber: number) => chart(page).locator(`[data-chart-bar="${weekNumber}"]`);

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
    priorWeeklyDistances: [12, 12],
    priorLongestRun: 10,
    activities: [
      run("w1-tue", "2026-12-08", 6),
      run("w1-sun", "2026-12-13", 10),
      run("w2-tue", "2026-12-15", 6),
      run("w2-sun", "2026-12-20", 12),
      run("w3-sun", "2026-12-27", 12),
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  await expect(chart(page).locator("[data-chart-week]")).toHaveCount(8);
  // week 1 is 16 km on an average of 12: a big step
  await expect(bar(page, 1)).toHaveAttribute("data-level", "warning");
  await expect(bar(page, 2)).toHaveAttribute("data-level", "warning");
  await expect(chart(page).locator("[data-chart-this-week]")).toHaveCount(0);
  await expect(chart(page).locator("[data-chart-headline]")).toHaveText(
    "Peak week18 kmweek 2 · big steps in weeks 1 and 2"
  );
  await expect(column(page, 2)).toHaveAccessibleName("Week 2, Dec 14 – Dec 20: 18 km, above your range by 0.7 km. Open week");

  // the same numbers are in a table for screen readers
  const table = page.getByRole("table", { name: "Weekly load" });
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("18 km");

  await day(page, "2026-12-20").click();
  await dialog(page).locator("input[type=number]").first().fill("10");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("16 km");
  await expect(bar(page, 2)).toHaveAttribute("data-level", "ok");

  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("18 km");
  await expect(bar(page, 2)).toHaveAttribute("data-level", "warning");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await expect(table.getByRole("row", { name: /Week 2/ })).toContainText("16 km");
});

test("clicking a chart week opens it beside the calendar and scrolls to its row", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 12, activities: [run("a", "2026-12-08", 10)] });
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto(`/plans/${plan.id}`);

  await column(page, 11).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}\\?week=11$`));
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2027-02-15");
  await expect(week(page, "2027-02-15")).toHaveAttribute("data-selected", "true");
  await expectClearOfHeader(page, "2027-02-15");

  // from the keyboard: arrows move between weeks, Enter opens one
  await page.evaluate(() => window.scrollTo(0, 0));
  await column(page, 1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(column(page, 2)).toBeFocused();
  await page.keyboard.press("End");
  await expect(column(page, 12)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2027-02-22");
  await expectClearOfHeader(page, "2027-02-22");
});

test.describe("a plan under way", () => {
  test.use({ today: "2026-12-17" });

  test("the chart shows what was run against the plan", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      weekCount: 3,
      activities: [
        run("done", "2026-12-08", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } }),
        run("missed", "2026-12-10", 6, { status: "missed" }),
        run("next", "2026-12-15", 10),
      ],
    });
    await page.goto(`/plans/${plan.id}`);

    // Week 1 ran less than planned, so its plan shows behind it; this week is volt
    await expect(chart(page).locator("[data-chart-planned]")).toHaveCount(1);
    await expect(bar(page, 1).locator("[data-chart-planned]")).toHaveCount(1);
    await expect(chart(page).locator("[data-chart-this-week]")).toContainText("This week");
    await expect(chart(page).locator("[data-chart-headline]")).toContainText("This week10 km");

    const table = page.getByRole("table", { name: "Weekly load" });
    await expect(table.getByRole("row", { name: /Week 1/ }).getByRole("cell")).toHaveText(["7 km", "—", "—", "14 km", "7 km"]);
  });
});
