import { day, dialog, expect, header, run, stat, waitForSave, test, week, planAction } from "./support/fixtures";

test("prior weeks feed the first week's chronic distance", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("a", "2026-12-08", 10)] });
  await page.goto(`/plans/${plan.id}`);

  const firstWeek = week(page, "2026-12-07");
  await firstWeek.locator("> div").first().click();
  await expect(stat(firstWeek, "chronic")).toContainText("—");
  await expect(stat(firstWeek, "acute")).toContainText("No earlier weeks to compare with");

  // the prompt in week 1 opens the Prior weeks dialog
  await firstWeek.getByRole("button", { name: "Add prior weeks" }).click();
  await dialog(page).getByLabel("Week of Nov 30, 2026").fill("30");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(stat(firstWeek, "chronic")).toHaveText("30 km1-week average");

  // the prompt stays until the longest run is filled in too
  await firstWeek.getByRole("button", { name: "Add prior weeks" }).click();
  await dialog(page).getByLabel("Longest run").fill("12");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(stat(firstWeek, "longest")).toContainText("longest, -17% on 6 weeks");
  await expect(firstWeek.getByRole("button", { name: "Add prior weeks" })).toHaveCount(0);

  // each dialog save is its own undo step
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(firstWeek, "longest")).toHaveText("10 kmlongest run");
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(firstWeek, "chronic")).toContainText("—");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await header(page).getByRole("button", { name: "Redo" }).click();
  await expect(stat(firstWeek, "longest")).toContainText("longest, -17% on 6 weeks");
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

  const secondWeek = week(page, "2026-12-14");
  await secondWeek.locator("> div").first().click();
  await expect(stat(secondWeek, "longest")).toContainText("+12% on 6 weeks");
  await expect(stat(secondWeek, "longest").locator("> div").first()).toHaveClass(/text-warning/);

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
  await expect(week(page, "2026-12-07").getByRole("button", { name: "Add prior weeks" })).toBeVisible();

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).priorLongestRun).toBeNull();
});

test("only week 1 of a plan without prior weeks shows the prompt, and partial history is marked", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 6, activities: [run("a", "2026-12-08", 10), run("b", "2026-12-15", 20)] });
  await page.goto(`/plans/${plan.id}`);

  await expect(page.getByRole("button", { name: "Add prior weeks" })).toHaveCount(1);
  await expect(week(page, "2026-12-07").getByRole("button", { name: "Add prior weeks" })).toBeVisible();

  const thirdWeek = week(page, "2026-12-21");
  await thirdWeek.locator("> div").first().click();
  await expect(stat(thirdWeek, "chronic")).toHaveText("15 km2-week average");

  const fifthWeek = week(page, "2027-01-04");
  await fifthWeek.locator("> div").first().click();
  await expect(stat(fifthWeek, "chronic")).toHaveText("7.5 km4-week average");
});

test("block bars are edited only in Edit blocks mode", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { weekCount: 8, blockStarts: ["2027-01-04"] });
  // Tall enough for every week below the load chart: a drag that has to scroll the page doesn't drop
  await page.setViewportSize({ width: 1280, height: 1000 });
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

  const firstWeek = week(page, "2026-12-07");
  await firstWeek.locator("> div").first().click();
  await firstWeek.getByRole("button", { name: "Generate week…" }).click();

  // the target is suggested from the last week (40 + 7.5%), and existing activities are replaced
  await expect(dialog(page).getByLabel("Weekly distance")).toHaveValue("43");
  await expect(dialog(page)).toContainText("This replaces the 1 activity already in this week.");
  await dialog(page).getByLabel("Runs").selectOption("3");
  await dialog(page).getByLabel("Weekly distance").fill("12");
  await dialog(page).getByRole("button", { name: "Replace week" }).click();

  await expect(stat(firstWeek, "acute")).toContainText("12 km");
  await expect(stat(firstWeek, "longest")).toContainText("5 km");
  await expect(day(page, "2026-12-13")).toContainText("Long");
  await expect(day(page, "2026-12-09")).toContainText("Workout");

  // undo brings the old week back
  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(stat(firstWeek, "acute")).toContainText("10 km");
  await header(page).getByRole("button", { name: "Redo" }).click();
  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities.map((a) => [a.date, a.distance, a.intenseDistance]).sort()).toEqual([
    ["2026-12-09", 3, 1],
    ["2026-12-11", 4, 0],
    ["2026-12-13", 5, 0],
  ]);
});

test("a week with runs marked done or missed can't be generated over", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("done", "2026-12-08", 10, { status: "completed" })] });
  await page.goto(`/plans/${plan.id}`);

  const firstWeek = week(page, "2026-12-07");
  await firstWeek.locator("> div").first().click();
  await firstWeek.getByRole("button", { name: "Generate week…" }).click();

  await expect(dialog(page)).toContainText("This week has runs marked done or missed.");
  await expect(dialog(page).getByLabel("Weekly distance")).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "OK" }).click();
  await expect(day(page, "2026-12-08")).toContainText("Easy 10 km");
});

test("acute distance is neutral in range, amber or red above it, and says when it's below", async ({ page, signIn, seedPlan }) => {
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
  await expect(level("2026-12-07")).toHaveClass(/text-warning/);
  await expect(level("2026-12-07")).toContainText("27 km, above the range by 1 km");
  await expect(level("2026-12-14")).toHaveAttribute("data-acute-level", "below");
  await expect(level("2026-12-14")).toHaveAttribute("title", "below range");
  await expect(level("2026-12-14")).not.toHaveClass(/text-(warning|alert)/);
  await expect(level("2026-12-21")).toHaveAttribute("data-acute-level", "ok");
  await expect(level("2026-12-28")).toHaveClass(/text-alert/);

  await week(page, "2026-12-14").locator("> div").first().click();
  await expect(week(page, "2026-12-14")).toContainText("below range");
});

test("blocks are labelled with their number, length and distance", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, {
    weekCount: 4,
    blockStarts: ["2026-12-21"],
    activities: [run("a", "2026-12-08", 10), run("b", "2026-12-15", 12), run("c", "2026-12-22", 20)],
  });
  await page.goto(`/plans/${plan.id}`);
  await expect(page.locator('[data-block="2026-12-07"]')).toHaveText("Block 1 · 2 weeks · 22 km");
  await expect(page.locator('[data-block="2026-12-21"]')).toHaveText("Block 2 · 2 weeks · 20 km");
});
