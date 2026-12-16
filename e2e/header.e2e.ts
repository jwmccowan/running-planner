import { accountMenuButton, dialog, expect, header, saveStatus, test, planAction } from "./support/fixtures";

test("the account menu closes with Escape or a click outside", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/");
  const signOut = page.getByRole("button", { name: "Sign out" });

  await accountMenuButton(page).click();
  await expect(signOut).toBeVisible();
  // Escape from an item puts focus back on the menu's button, rather than losing it with the menu
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Account" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(signOut).toBeHidden();
  await expect(accountMenuButton(page)).toBeFocused();

  await accountMenuButton(page).click();
  await expect(signOut).toBeVisible();
  await page.getByRole("heading", { name: "Your plans" }).click();
  await expect(signOut).toBeHidden();
});

test("signing out saves the latest edits first", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await accountMenuButton(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect((await dbPlan(plan.id, me)).name).toBe("Renamed");
});

test("signing out with edits that couldn't be saved asks first", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn(), { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void (dialogs.length === 1 ? d.dismiss() : d.accept());
  });
  await page.route(`**/plans/${plan.id}`, (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(saveStatus(page)).toHaveText("Not saved");

  await accountMenuButton(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(dialogs).toEqual([
    "Your latest changes couldn't be saved. Leave without them?",
    "Your latest changes couldn't be saved. Leave without them?",
  ]);
});

test("the plan menu closes with Escape, back to its button", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me);
  await page.goto(`/plans/${plan.id}`);
  const menuButton = header(page).getByRole("button", { name: "More actions" });

  await menuButton.click();
  await page.keyboard.press("Tab");
  await expect(header(page).getByRole("button", { name: "Plan settings" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(header(page).getByRole("button", { name: "Plan settings" })).toBeHidden();
  await expect(menuButton).toBeFocused();
});
