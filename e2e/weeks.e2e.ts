import { isRun } from "../lib/types";
import { day, dialog, expect, header, openWeek, run, sheet, stat, waitForSave, test, week, planAction } from "./support/fixtures";

test("prior weeks feed the first week's 4-week average", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("a", "2026-12-08", 10)] });
  await page.goto(`/plans/${plan.id}`);

  // A plan that hasn't started shows week 1 beside the calendar
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
  await expect(stat(sheet(page), "acute")).toContainText("—");
  await expect(stat(sheet(page), "acute")).toContainText("no earlier weeks to compare with");

  // the prompt in week 1 opens the Prior weeks dialog
  await sheet(page).getByRole("button", { name: "Add prior weeks" }).click();
  await dialog(page).getByLabel("Week of Nov 30, 2026").fill("30");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(stat(sheet(page), "acute")).toContainText("Against last week33%of 30 km, below your range");

  // the prompt stays until the longest run is filled in too
  await sheet(page).getByRole("button", { name: "Add prior weeks" }).click();
  await dialog(page).getByLabel("Longest run").fill("12");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(stat(sheet(page), "longest")).toContainText("-17% on your last 6 weeks");
  await expect(page.getByRole("button", { name: "Add prior weeks" })).toHaveCount(0);

  // each dialog save is its own undo step
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(sheet(page), "longest")).toHaveText("Long run10 km100% of the week");
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(sheet(page), "acute")).toContainText("—");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await header(page).getByRole("button", { name: "Redo" }).click();
  await expect(stat(sheet(page), "longest")).toContainText("-17% on your last 6 weeks");
  await waitForSave(page);
  expect(await dbPlan(plan.id, me)).toMatchObject({ priorWeeklyDistances: [30], priorLongestRun: 12 });
});

test("runs over 10% and 30% longer than the previous 6 weeks' longest are flagged", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    priorWeeklyDistances: [40],
    priorLongestRun: 16,
    activities: [
      run("w1", "2026-12-13", 17), // +6.3% on the prior 16 km
      run("w2", "2026-12-20", 19), // +11.8% on 17 km
      run("w3", "2026-12-27", 25), // +31.6% on 19 km
      run("w3-missed", "2026-12-26", 30, { status: "missed" }),
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  await expect(day(page, "2026-12-13").locator("[data-long-run]")).toHaveCount(0);
  await expect(day(page, "2026-12-20").locator('[data-long-run="warning"]')).toBeVisible();
  await expect(day(page, "2026-12-27").locator('[data-long-run="alert"]')).toBeVisible();
  await expect(day(page, "2026-12-26").locator("[data-long-run]")).toHaveCount(0);
  await expect(
    page.getByRole("img", { name: "19 km is +12% on your longest run in the previous 6 weeks (17 km)" })
  ).toBeVisible();
  // the week's row marks the long run too
  await expect(week(page, "2026-12-14").getByRole("img", { name: "Long run 19 km, a big step" })).toBeVisible();

  await openWeek(page, "2026-12-14");
  await expect(stat(sheet(page), "longest")).toContainText("100% of the week · +12% on your last 6 weeks");
  await expect(stat(sheet(page), "longest").locator("> div").nth(1)).toHaveClass(/text-warning/);
  // with the distance that fits, and a link to the chart that explains it
  await expect(sheet(page).locator('[data-big-step="long"]')).toContainText(
    "Long run 12% longer than your last 6 weeks, a big step. 18.5 km keeps it within 10%."
  );
  await expect(sheet(page).getByRole("link", { name: "Why?" })).toHaveAttribute("href", `/plans/${plan.id}/insights?week=2#long-run`);

  // a shorter prior longest run makes week 1's run a jump too
  await planAction(page, "Prior weeks");
  await expect(dialog(page).getByLabel("Longest run")).toHaveValue("16");
  await dialog(page).getByLabel("Longest run").fill("13");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(day(page, "2026-12-13").locator('[data-long-run="alert"]')).toBeVisible(); // 17 km is +30.8% on 13 km

  // and without one, week 1's run has nothing to compare against
  await planAction(page, "Prior weeks");
  await dialog(page).getByLabel("Longest run").fill("");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(day(page, "2026-12-13").locator("[data-long-run]")).toHaveCount(0);
  await expect(page.locator("[data-calendar]").getByRole("button", { name: "Add prior weeks" })).toBeVisible();

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).priorLongestRun).toBeNull();
});

test("races aren't flagged as long-run jumps", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    priorWeeklyDistances: [30],
    priorLongestRun: 12,
    activities: [run("race", "2026-12-13", 21.1, { runType: "race", name: "Half marathon", intenseDistance: 21.1 })],
  });
  await page.goto(`/plans/${plan.id}`);
  await expect(day(page, "2026-12-13")).toContainText("Half marathon");
  await expect(day(page, "2026-12-13").locator("[data-long-run]")).toHaveCount(0);
});

test("only week 1 of a plan without prior weeks shows the prompt, and partial history is marked", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 6, activities: [run("a", "2026-12-08", 10), run("b", "2026-12-15", 20)] });
  await page.goto(`/plans/${plan.id}`);

  const calendar = page.locator("[data-calendar]");
  await expect(calendar.getByRole("button", { name: "Add prior weeks" })).toHaveCount(1);
  await expect(week(page, "2026-12-07").locator("..").getByRole("button", { name: "Add prior weeks" })).toBeVisible();

  await openWeek(page, "2026-12-21");
  await expect(stat(sheet(page), "acute")).toContainText("Against the last 2 weeks");
  await expect(stat(sheet(page), "acute")).toContainText("of 15 km");
  await expect(sheet(page).getByRole("button", { name: "Add prior weeks" })).toHaveCount(0);

  await openWeek(page, "2027-01-04");
  await expect(stat(sheet(page), "acute")).toContainText("Against the last four");
  await expect(stat(sheet(page), "acute")).toContainText("of 7.5 km");
});

test("block bars are edited only in Edit blocks mode", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 8, blockStarts: ["2027-01-04"] });
  // Tall enough for every week below the load chart: a drag that has to scroll the page doesn't drop
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.goto(`/plans/${plan.id}`);
  const addButtons = page.getByRole("button", { name: "+ block" });
  const removeButtons = page.getByRole("button", { name: "Remove block" });
  const gap = (startDate: string) => week(page, startDate).locator("..");

  await expect(addButtons).toHaveCount(0);
  await expect(removeButtons).toHaveCount(0);

  await planAction(page, "Edit blocks");
  await expect(addButtons).toHaveCount(6);
  await gap("2026-12-21").getByRole("button", { name: "+ block" }).click();
  await gap("2027-01-04").getByTitle("Remove block").click();
  await expect(removeButtons).toHaveCount(1);

  await gap("2026-12-21").getByTitle("Drag to move block").dragTo(week(page, "2027-01-11"));
  await expect(gap("2027-01-11").getByTitle("Drag to move block")).toBeVisible();
  await expect(gap("2026-12-21").getByTitle("Drag to move block")).toHaveCount(0);

  await header(page).getByRole("button", { name: "Done editing blocks" }).click();
  await expect(addButtons).toHaveCount(0);

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).blockStarts).toEqual(["2027-01-11"]);
});

test("generating a week replaces its activities with runs that add up to the target", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    priorWeeklyDistances: [40],
    activities: [run("old", "2026-12-08", 10)],
  });
  await page.goto(`/plans/${plan.id}`);

  await openWeek(page, "2026-12-07");
  await sheet(page).getByRole("button", { name: "Generate week…" }).click();

  // the target is suggested from the last week (40 + 7.5%), and existing activities are replaced
  await expect(dialog(page).getByLabel("Weekly distance")).toHaveValue("43");
  await expect(dialog(page)).toContainText("This replaces the 1 activity already in this week.");
  await dialog(page).getByLabel("Runs").selectOption("3");
  await dialog(page).getByLabel("Weekly distance").fill("12");
  await dialog(page).getByRole("button", { name: "Replace week" }).click();

  await expect(stat(sheet(page), "ran")).toHaveText("Planned12 km");
  await expect(stat(sheet(page), "longest")).toContainText("5.5 km");
  await expect(day(page, "2026-12-13")).toContainText("Long");
  await expect(day(page, "2026-12-09")).toContainText("Workout");

  // undo brings the old week back
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(sheet(page), "ran")).toHaveText("Planned10 km");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities.filter(isRun).map((a) => [a.date, a.distance, a.intenseDistance]).sort()).toEqual([
    ["2026-12-09", 4, 2],
    ["2026-12-11", 2.5, 0],
    ["2026-12-13", 5.5, 0],
  ]);
});

test("a week with runs marked done or missed can't be generated over", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("done", "2026-12-08", 10, { status: "completed" })] });
  await page.goto(`/plans/${plan.id}`);

  await openWeek(page, "2026-12-07");
  const generate = sheet(page).getByRole("button", { name: "Generate week…" });
  await expect(generate).toBeDisabled();
  await expect(generate).toHaveAccessibleDescription("Runs are marked done or missed, so this week can't be generated.");
  await expect(day(page, "2026-12-08")).toContainText("Easy 10 km");
});

test("a week's total is neutral in range, amber or red above it, and says when it's below", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    priorWeeklyDistances: [20, 20, 20, 20],
    activities: [
      run("w1", "2026-12-08", 27), // 1.35× chronic 20 km
      run("w2", "2026-12-15", 10), // 0.46× chronic 21.75 km
      run("w3", "2026-12-22", 20), // 0.92× chronic 19.25 km
      run("w4", "2026-12-29", 40), // 2.08× chronic 19.25 km
    ],
  });
  await page.goto(`/plans/${plan.id}`);

  const level = (start: string) => week(page, start).locator("[data-acute-level]");
  await expect(level("2026-12-07")).toHaveAttribute("data-acute-level", "warning");
  await expect(level("2026-12-07").locator('[data-step="warning"]')).toHaveText("▲");
  await expect(level("2026-12-07")).toContainText("27 km, above your range by 1 km");
  await expect(level("2026-12-14")).toHaveAttribute("data-acute-level", "below");
  await expect(level("2026-12-14")).toHaveAttribute("title", "below your range");
  await expect(level("2026-12-14").locator("[data-step]")).toHaveCount(0);
  await expect(level("2026-12-21")).toHaveAttribute("data-acute-level", "ok");
  await expect(level("2026-12-28").locator('[data-step="alert"]')).toHaveText("▲");

  // the sheet gives the percentage, the words, and what fits
  await openWeek(page, "2026-12-07");
  await expect(stat(sheet(page), "acute")).toContainText("▲ 135%of 20 km, above your range by 1 km");
  await expect(sheet(page).locator('[data-big-step="week"]')).toContainText(
    "135% of its 4-week average, a big step. 26 km keeps it within your range."
  );
  await openWeek(page, "2026-12-14");
  await expect(sheet(page)).toContainText("below your range");
  await expect(sheet(page).locator("[data-big-step]")).toHaveCount(0);
});

test("blocks are labelled with their number, length and distance", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 4,
    blockStarts: ["2026-12-21"],
    activities: [run("a", "2026-12-08", 10), run("b", "2026-12-15", 12), run("c", "2026-12-22", 20)],
  });
  await page.goto(`/plans/${plan.id}`);
  await expect(page.locator('[data-block="2026-12-07"]:visible')).toHaveText("Block 1 · 2 weeks · 22 km");
  await expect(page.locator('[data-block="2026-12-21"]:visible')).toHaveText("Block 2 · 2 weeks · 20 km");
});
