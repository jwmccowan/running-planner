import { accountMenuButton, dialog, expect, header, test } from "./support/fixtures";

test("the account menu closes with Escape or a click outside", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/");
  const signOut = page.getByRole("button", { name: "Sign out" });

  await accountMenuButton(page).click();
  await expect(signOut).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(signOut).toBeHidden();

  await accountMenuButton(page).click();
  await expect(signOut).toBeVisible();
  await page.getByRole("heading", { name: "Your plans" }).click();
  await expect(signOut).toBeHidden();
});

test("signing out with unsaved edits asks first", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn(), { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void (dialogs.length === 1 ? d.dismiss() : d.accept());
  });

  await header(page).getByRole("button", { name: "Plan settings" }).click();
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  await accountMenuButton(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(dialogs).toEqual([
    "You have unsaved changes. Leave without saving?",
    "You have unsaved changes. Leave without saving?",
  ]);
});
