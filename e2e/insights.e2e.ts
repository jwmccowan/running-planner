import type { Page } from "@playwright/test";
import { day, expect, header, openWeek, run, sheet, stat, test } from "./support/fixtures";

const tabs = (page: Page) => page.getByRole("navigation", { name: "Plan tabs" });
const insight = (page: Page, id: string) => page.locator(`[data-insight="${id}"]`);

// Four weeks of 20 km before the plan, then a week that builds to 27 km (1.35×) with a 14 km long run (+40%)
const steady = {
  weekCount: 6,
  priorWeeklyDistances: [20, 20, 20, 20],
  priorLongestRun: 10,
  activities: [
    run("w1", "2026-12-08", 6.5),
    run("w1-thu", "2026-12-10", 6.5),
    run("w1-long", "2026-12-13", 14, { runType: "long", name: "Long run" }),
    run("w2", "2026-12-15", 10),
    run("w2-sat", "2026-12-19", 10),
    run("w3", "2026-12-22", 10, { runType: "workout", name: "Workout", intenseDistance: 8 }),
    run("w3-sat", "2026-12-26", 10),
  ],
};

test("switching tabs keeps unsaved edits and undo, and a laptop keeps the open week", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, steady);
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-08").locator("[data-status]").click();
  await expect(day(page, "2026-12-08").locator("[data-status]")).toHaveAttribute("data-status", "completed");
  await openWeek(page, "2026-12-14");
  await expect(tabs(page).getByRole("link", { name: "Insights" })).toHaveAttribute("href", `/plans/${plan.id}/insights?week=2`);

  await tabs(page).getByRole("link", { name: "Insights" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}/insights\\?week=2$`));
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
  await header(page).getByRole("button", { name: "Undo" }).click();

  await tabs(page).getByRole("link", { name: "Plan", exact: true }).click();
  await expect(day(page, "2026-12-08").locator("[data-status]")).toHaveAttribute("data-status", "planned");
  await expect(header(page).getByRole("button", { name: "Redo" })).toBeEnabled();
});

test("Insights names its charts, answers above them, and opens a week beside them", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, steady);
  await page.goto(`/plans/${plan.id}/insights`);

  await expect(page.locator("[data-insight]")).toHaveCount(7);
  for (const title of ["Blocks", "Against the last four", "Long run", "Easy and intense", "Run types"]) {
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  await expect(insight(page, "ran").locator("[data-chart-headline]")).toHaveText("Planned67 kmover 6 weeks · nothing marked done yet");
  await expect(insight(page, "big-steps").locator("[data-chart-headline]")).toHaveText("Big steps2in week 1 · 1 of them much bigger");
  await expect(insight(page, "mix").locator("[data-chart-headline]")).toContainText("Long runs21%");
  // before one is chosen, the panel shows week 1, as on every tab
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");

  // a big step in the list opens its week
  await insight(page, "big-steps").getByRole("button", { name: /Week 1 · 27 km, a big step/ }).click();
  await expect(page).toHaveURL(/\?week=1$/);
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");

  // so does a week in any chart, and the sheet leads back to the plan
  await insight(page, "against").locator('[data-chart-week="3"]').click();
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-21");
  await expect(stat(sheet(page), "easy")).toContainText("60%");
  await sheet(page).getByRole("link", { name: "Open in Plan" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}\\?week=3$`));
  await expect(page.locator('[data-week-start="2026-12-21"]')).toHaveAttribute("data-selected", "true");
});

test("the Plan tab lists big steps, each linking to the chart that explains it", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, steady);
  await page.goto(`/plans/${plan.id}`);

  const steps = page.locator("[data-big-steps]");
  await expect(steps.getByRole("listitem")).toHaveText([
    /▲ Week 1 · 27 km, a big step\s*See in Insights/,
    /▲ Week 1 · long run 14 km, a much bigger step\s*See in Insights/,
  ]);
  await steps.getByRole("link", { name: "See in Insights" }).nth(1).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}/insights\\?week=1#long-run$`));
  await expect(insight(page, "long-run")).toBeInViewport();
});

test("a missed run says once how it changes the weeks after it", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 5,
    priorWeeklyDistances: [30, 30, 30, 30],
    activities: [
      run("w1", "2026-12-08", 30),
      run("w2", "2026-12-15", 30),
      run("w3", "2026-12-22", 30),
      run("w4", "2026-12-29", 18, { status: "completed" }),
      run("w4-sun", "2027-01-03", 12, { runType: "long", name: "Long run", status: "missed" }),
      run("w5", "2027-01-05", 36),
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  await openWeek(page, "2026-12-28");
  await expect(sheet(page).locator("[data-missed-effect]")).toHaveText(
    "Sunday's 12 km missed. Week 5 is now 133% of its 4-week average (120% as planned): a big step. 35 km keeps it within your range."
  );
  await expect(stat(sheet(page), "ran")).toContainText("Ran18 kmof 30 km planned");

  await openWeek(page, "2027-01-04");
  await expect(sheet(page).locator("[data-missed-effect]")).toHaveCount(0);
  await expect(stat(sheet(page), "acute")).toContainText("133%of 27 km, above your range by 0.9 km · 120% as planned");
  await expect(sheet(page).locator('[data-big-step="week"]')).toContainText("Recent weeks were lighter than planned.");

  // marking it planned again puts the plan back
  await openWeek(page, "2026-12-28");
  await sheet(page).getByRole("button", { name: "Missed: mark planned" }).click();
  await expect(sheet(page).locator("[data-missed-effect]")).toHaveCount(0);
});
