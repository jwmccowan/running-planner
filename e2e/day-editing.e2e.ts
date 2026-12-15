import { day, dialog, expect, header, openWeek, run, sheet, stat, waitForSave, test } from "./support/fixtures";

test("add an activity in the day editor and save it", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me);
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-08").click();
  await expect(dialog(page).getByRole("heading")).toHaveText("Tuesday, December 8, 2026");
  await dialog(page).getByRole("button", { name: "+ Add activity" }).click();
  await dialog(page).locator("input[type=number]").first().fill("8");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  await expect(day(page, "2026-12-08").locator("[draggable=true]")).toContainText("Easy");
  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities).toMatchObject([{ date: "2026-12-08", distance: 8, name: "Easy run", type: "run" }]);
});

test("saving the day editor changes only what was changed, and unchanged it's nothing to undo", async ({
  page,
  signIn,
  seedPlan,
  dbPlan,
}) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("first", "2026-12-08", 5), run("second", "2026-12-08", 7)] });
  await page.goto(`/plans/${plan.id}`);
  const undo = header(page).getByRole("button", { name: "Undo" });

  await day(page, "2026-12-08").click();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(undo).toBeDisabled();

  await day(page, "2026-12-08").click();
  await dialog(page).getByLabel("Distance (km)").last().fill("9");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(undo).toBeEnabled();
  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities).toMatchObject([
    { id: "first", distance: 5 },
    { id: "second", distance: 9 },
  ]);

  await undo.click();
  await expect(undo).toBeDisabled();
});

test("the day editor allows 3 activities and flags invalid values", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me);
  await page.goto(`/plans/${plan.id}`);
  await day(page, "2026-12-08").click();

  const add = dialog(page).getByRole("button", { name: "+ Add activity" });
  const save = dialog(page).getByRole("button", { name: "Save" });
  for (let i = 0; i < 3; i++) await add.click();
  await expect(add).toBeDisabled();
  await expect(dialog(page)).toContainText("Up to 3 activities per day");

  const [distance, intense] = await dialog(page).locator("input[type=number]").all();
  await distance.fill("400");
  await expect(dialog(page)).toContainText("Distance must be 0–300 km");
  await expect(save).toBeDisabled();

  await distance.fill("5");
  await intense.fill("6");
  await expect(dialog(page)).toContainText("Intense distance can't be more than the distance");
  await expect(save).toBeDisabled();

  await intense.fill("0");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(day(page, "2026-12-08").locator("[draggable=true]")).toHaveCount(3);
});

test("drag an activity to another day, but not onto a full day", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const full = ["x", "y", "z"].map((id) => run(id, "2026-12-11", 3));
  const plan = await seedPlan(me, { activities: [run("mover", "2026-12-08", 6), run("other", "2026-12-09", 5), ...full] });
  await page.goto(`/plans/${plan.id}`);
  const chips = (date: string) => day(page, date).locator("[draggable=true]");

  await chips("2026-12-08").dragTo(day(page, "2026-12-10"));
  await expect(chips("2026-12-08")).toHaveCount(0);
  await expect(chips("2026-12-10")).toHaveCount(1);

  await chips("2026-12-09").dragTo(day(page, "2026-12-11"));
  await expect(chips("2026-12-11")).toHaveCount(3);
  await expect(chips("2026-12-09")).toHaveCount(1);

  await waitForSave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.activities.find((a) => a.id === "mover")?.date).toBe("2026-12-10");
});

test("the status button cycles without opening the day editor", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("easy", "2026-12-08", 6)] });
  await page.goto(`/plans/${plan.id}`);

  const status = day(page, "2026-12-08").locator("[data-status]");
  await expect(status).toHaveAttribute("data-status", "planned");
  await status.click();
  await expect(status).toHaveAttribute("data-status", "completed");
  await status.click();
  await expect(status).toHaveAttribute("data-status", "missed");
  await expect(dialog(page)).toHaveCount(0);

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities[0].status).toBe("missed");
});

test("a run marked done records what was run, editable in the day editor without changing the plan", async ({
  page,
  signIn,
  seedPlan,
  dbPlan,
}) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("easy", "2026-12-08", 8)] });
  await page.goto(`/plans/${plan.id}`);

  // Done logs it as planned
  await day(page, "2026-12-08").locator("[data-status]").click();
  await expect(day(page, "2026-12-08")).toContainText("Easy 8 km");

  // Tapping the chip opens the editor, where the distance run can differ from the plan
  await day(page, "2026-12-08").click();
  await expect(dialog(page).getByLabel("Planned distance", { exact: true })).toHaveValue("8");
  await dialog(page).getByLabel("Distance run", { exact: true }).fill("7");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  // What was run, then the plan; in words for screen readers and on hover
  const chip = day(page, "2026-12-08").locator("[draggable=true]");
  await expect(chip.locator("span[aria-hidden=true]")).toHaveText("7 / 8 km");
  await expect(chip.locator(".sr-only")).toHaveText("7 km, 8 km planned");
  await expect(chip.getByTitle("Easy run, 7 km, 8 km planned")).toBeVisible();
  // The week counts what was run
  await openWeek(page, "2026-12-07");
  await expect(sheet(page).getByRole("button", { name: "Easy, 7 km, 8 km planned, done. Edit day" })).toBeVisible();
  await expect(stat(sheet(page), "ran")).toHaveText("Ran7 kmof 8 km planned");
  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities[0]).toMatchObject({
    distance: 8,
    status: "completed",
    actual: { distance: 7, intenseDistance: 0 },
  });
});

test("notes written in the day editor show on the activity and are saved", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("intervals", "2026-12-10", 10, { runType: "workout", name: "Intervals" })] });
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-10").click();
  await dialog(page).getByLabel("Notes").fill("  6 × 800 m at 5k pace\n90 s jog  ");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  // On hover in the calendar, and under the run in its week
  await expect(day(page, "2026-12-10").getByTitle(/6 × 800 m at 5k pace/)).toBeVisible();
  await openWeek(page, "2026-12-07");
  await expect(sheet(page).locator("[data-activity-notes]")).toHaveText("6 × 800 m at 5k pace 90 s jog");

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities[0].notes).toBe("6 × 800 m at 5k pace\n90 s jog");

  // Emptying them removes them
  await day(page, "2026-12-10").click();
  await expect(dialog(page).getByLabel("Notes")).toHaveValue("6 × 800 m at 5k pace\n90 s jog");
  await dialog(page).getByLabel("Notes").fill(" ");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page).locator("[data-activity-notes]")).toHaveCount(0);
  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities[0]).not.toHaveProperty("notes");
});

test("a blank name follows the type, and a custom name is kept", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("a", "2026-12-08", 8), run("b", "2026-12-10", 5, { name: "Parkrun" })] });
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-08").click();
  await expect(dialog(page).getByLabel("Name")).toHaveValue("");
  await dialog(page).getByLabel("Type").selectOption("long");
  await expect(dialog(page).getByLabel("Name")).toHaveAttribute("placeholder", "Long run");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  await day(page, "2026-12-10").click();
  await expect(dialog(page).getByLabel("Name")).toHaveValue("Parkrun");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).activities.find((a) => a.id === "a")).toMatchObject({ name: "Long run", runType: "long" });
});
