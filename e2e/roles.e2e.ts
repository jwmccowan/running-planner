import { day, dialog, expect, header, planAction, run, saveStatus, sheet, test } from "./support/fixtures";

// Roles before sharing ships (PLAN.md step 9a): members are added straight to the database here

test.describe("a viewer", () => {
  // Wednesday of week 1 of a plan starting 2026-12-07
  test.use({ today: "2026-12-09" });

  test("sees the plan with no way to change it", async ({ page, signIn, seedPlan, setMember }) => {
    const owner = await signIn();
    const plan = await seedPlan(owner, {
      activities: [
        run("mon", "2026-12-07", 5, { status: "completed" }),
        run("wed", "2026-12-09", 6),
        run("sun", "2026-12-13", 14, { runType: "long", name: "Long run" }),
      ],
    });
    const viewer = await signIn();
    await setMember(plan.id, viewer, "viewer");

    await page.goto(`/plans/${plan.id}`);
    await expect(header(page).getByText("View only")).toBeVisible();
    for (const name of ["Undo", "Redo", "More actions"]) {
      await expect(header(page).getByRole("button", { name })).toHaveCount(0);
    }
    await expect(saveStatus(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add prior weeks" })).toHaveCount(0);

    // The calendar shows what's done, with nothing to drag or tap
    const mon = day(page, "2026-12-07");
    await expect(mon.locator("[data-activity]")).toHaveAttribute("draggable", "false");
    await expect(mon.getByRole("button")).toHaveCount(0);
    await expect(mon.locator('[data-status="completed"]')).toBeVisible();

    // Choosing a day opens its week, not the day editor
    await day(page, "2026-12-09").click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
    await expect(sheet(page).getByRole("img", { name: "Done" })).toBeVisible();
    await expect(sheet(page).getByRole("button", { name: /mark/ })).toHaveCount(0);
    await expect(sheet(page).getByText("Edit a day")).toHaveCount(0);
    await expect(sheet(page).getByRole("button", { name: "Generate week…" })).toHaveCount(0);

    // A day in the address opens its week too
    await page.goto(`/plans/${plan.id}?day=2026-12-13`);
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
    await expect(dialog(page)).toHaveCount(0);

    // Today shows the runs without Log…
    await page.goto(`/plans/${plan.id}/today`);
    await expect(page.locator('[data-log-row="wed"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /: log$/ })).toHaveCount(0);

  });
});

test.describe("an editor", () => {
  test("edits and saves, and can change the plan's settings but not delete it", async ({
    page,
    signIn,
    seedPlan,
    setMember,
    dbPlan,
  }) => {
    const owner = await signIn();
    const plan = await seedPlan(owner, { activities: [run("tue", "2026-12-08", 6)] });
    const coach = await signIn();
    await setMember(plan.id, coach, "editor");

    await page.goto(`/plans/${plan.id}`);
    await day(page, "2026-12-08").getByRole("button", { name: "Planned: mark done" }).click();
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect(saveStatus(page)).toHaveText("Saved");
    expect((await dbPlan(plan.id, owner)).activities[0].status).toBe("completed");

    await planAction(page, "Plan settings");
    await expect(dialog(page).getByRole("button", { name: "Save" })).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: "Delete plan" })).toHaveCount(0);
  });

  test("made a viewer while the plan is open gets a clear message, not Retry", async ({ page, signIn, seedPlan, setMember, dbPlan }) => {
    const owner = await signIn();
    const plan = await seedPlan(owner, { activities: [run("tue", "2026-12-08", 6)] });
    const coach = await signIn();
    await setMember(plan.id, coach, "editor");

    await page.goto(`/plans/${plan.id}`);
    await expect(saveStatus(page)).toHaveText("Saved");
    await setMember(plan.id, coach, "viewer");

    await day(page, "2026-12-08").getByRole("button", { name: "Planned: mark done" }).click();
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect(saveStatus(page)).toHaveText("Not saved");
    await expect(page.getByText("You can no longer change this plan, so your latest changes weren't saved.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
    expect((await dbPlan(plan.id, owner)).activities[0].status).toBeUndefined();

    await page.getByRole("button", { name: "Reload" }).click();
    await expect(header(page).getByText("View only")).toBeVisible();
  });
});
