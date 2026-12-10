import { day, dialog, expect, header, saveStatus, test, planAction } from "./support/fixtures";

test("Escape closes a dialog without applying its changes, and it opens again", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn());
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-08").click();
  await dialog(page).getByRole("button", { name: "+ Add activity" }).click();
  await page.keyboard.press("Escape");

  await expect(dialog(page)).toHaveCount(0);
  await expect(day(page, "2026-12-08").locator("[draggable=true]")).toHaveCount(0);
  await expect(saveStatus(page)).toHaveText("Saved");

  await day(page, "2026-12-08").click();
  await expect(dialog(page)).toBeVisible();
});

test("clicking outside a dialog closes it", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn(), { name: "Original" });
  await page.goto(`/plans/${plan.id}`);

  await planAction(page, "Plan settings");
  await dialog(page).getByLabel("Name").fill("Renamed");
  await dialog(page).getByText("Weeks").click();
  await expect(dialog(page)).toBeVisible();

  await page.mouse.click(5, 5);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Original");
});

test("selecting text in a dialog and letting go outside it leaves it open", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn(), { name: "Original" });
  await page.goto(`/plans/${plan.id}`);

  await planAction(page, "Plan settings");
  const name = dialog(page).getByLabel("Name");
  await name.fill("Renamed");
  const box = await name.boundingBox();
  if (!box) throw new Error("The name field has no box");
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 5 });
  await page.mouse.up();
  await expect(dialog(page)).toBeVisible();
  await expect(name).toHaveValue("Renamed");

  // a click that starts outside still closes it
  await page.mouse.click(5, 5);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Original");
});

test("focus moves into a dialog, can't reach the page behind, and returns to the button that opened it", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn());
  await page.goto(`/plans/${plan.id}`);
  // Plan settings opens from the ⋯ menu, so focus returns to the menu's button
  const opener = header(page).getByRole("button", { name: "More actions" });

  await planAction(page, "Plan settings");
  await expect(dialog(page).getByLabel("Name")).toBeFocused();
  // Past the last button focus goes to the browser itself (the page body here), never to the page behind
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const focusOnPage = await dialog(page).evaluate(
      (d) => !d.contains(document.activeElement) && document.activeElement !== document.body
    );
    expect(focusOnPage).toBe(false);
  }

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("dialogs are named by their heading and their fields by their labels", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn());
  await page.goto(`/plans/${plan.id}`);

  await planAction(page, "Plan settings");
  const settings = page.getByRole("dialog", { name: "Plan settings" });
  await expect(settings.getByLabel("Name")).toHaveValue("Test plan");
  await expect(settings.getByLabel("Start date")).toHaveValue("2026-12-07");
  await expect(settings.getByLabel("Weeks")).toHaveValue("4");
  await settings.getByRole("button", { name: "Cancel" }).click();

  await planAction(page, "Prior weeks");
  const prior = page.getByRole("dialog", { name: "Prior weeks" });
  await expect(prior).toHaveAccessibleDescription(/before the plan starts/);
  await expect(prior.getByLabel("Week of Nov 30, 2026")).toBeVisible();
  await prior.getByRole("button", { name: "Cancel" }).click();

  await day(page, "2026-12-08").click();
  const editor = page.getByRole("dialog", { name: "Tuesday, December 8, 2026" });
  await editor.getByRole("button", { name: "+ Add activity" }).click();
  await expect(editor.getByLabel("Type")).toHaveValue("easy");
  // a blank name follows the type, shown as the placeholder
  await expect(editor.getByLabel("Name")).toHaveValue("");
  await expect(editor.getByLabel("Name")).toHaveAttribute("placeholder", "Easy run");
  await editor.getByLabel("Distance (km)").fill("8");
  await editor.getByLabel("Intense (km)").fill("2");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(day(page, "2026-12-08")).toContainText("Easy 8 km");
});
