import type { Page } from "@playwright/test";
import { day, dialog, expect, header, run, saveStatus, siteHeader, test, waitForAutosave, waitForSave, planAction } from "./support/fixtures";

test("edits save themselves a moment later, and so do undo and redo", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  await expect(saveStatus(page)).toHaveText("Saved");

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(saveStatus(page)).toHaveText("Saving…");
  await waitForAutosave(page);
  expect(await dbPlan(plan.id, me)).toMatchObject({ name: "Renamed", version: 2 });

  await header(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("h1")).toHaveText("Original");
  await waitForAutosave(page);
  expect(await dbPlan(plan.id, me)).toMatchObject({ name: "Original", version: 3 });

  await header(page).getByRole("button", { name: "Redo" }).click();
  await waitForAutosave(page);
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Renamed");
});

test("quick edits are saved together", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { activities: [run("a", "2026-12-08", 6), run("b", "2026-12-10", 8)] });
  await page.goto(`/plans/${plan.id}`);

  await day(page, "2026-12-08").locator("[data-status]").click();
  await day(page, "2026-12-10").locator("[data-status]").click();
  await day(page, "2026-12-10").locator("[data-status]").click();
  await waitForAutosave(page);
  const saved = await dbPlan(plan.id, me);
  expect(saved.version).toBe(2);
  expect(saved.activities.map((a) => a.status)).toEqual(["completed", "missed"]);
});

test("a save from a stale tab is rejected and Reload shows the latest", async ({ page, signIn, seedPlan, dbPlan, saveFromElsewhere }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);

  await saveFromElsewhere(plan.id, me, { name: "Changed in another tab" });

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Stale edit");
  await dialog(page).getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("This plan was changed somewhere else")).toBeVisible();
  await expect(saveStatus(page)).toHaveText("Not saved");
  expect((await dbPlan(plan.id, me)).name).toBe("Changed in another tab");

  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.locator("h1")).toHaveText("Changed in another tab");
  await expect(page.getByText("This plan was changed somewhere else")).toHaveCount(0);
});

// What the browser sends when you switch back to the tab's window
const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("coming back to the plan loads changes made elsewhere, and later edits save", async ({
  page,
  signIn,
  seedPlan,
  dbPlan,
  saveFromElsewhere,
}) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  await comeBack(page);
  await expect(page.getByText("This plan was changed somewhere else, e.g. by Claude")).toHaveCount(0);

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await waitForSave(page);
  await saveFromElsewhere(plan.id, me, { name: "Changed by Claude" });
  await comeBack(page);

  await expect(page.locator("h1")).toHaveText("Changed by Claude");
  await expect(page.getByText("This plan was changed somewhere else, e.g. by Claude")).toBeVisible();
  await expect(saveStatus(page)).toHaveText("Saved");
  // Undoing would bring back the old plan over the newer one
  await expect(header(page).getByRole("button", { name: "Undo" })).toBeDisabled();

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Changed by Claude, then me");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await waitForSave(page);
  expect(await dbPlan(plan.id, me)).toMatchObject({ name: "Changed by Claude, then me", version: 4 });

  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("This plan was changed somewhere else, e.g. by Claude")).toHaveCount(0);
});

test("coming back doesn't replace the plan under an open dialog or unsaved edits", async ({
  page,
  signIn,
  seedPlan,
  saveFromElsewhere,
}) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  await saveFromElsewhere(plan.id, me, { name: "Changed by Claude" });

  await day(page, "2026-12-08").click();
  await comeBack(page);
  await expect(dialog(page)).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Original");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  // Edits that couldn't be saved stay; saving them finds the conflict
  // Saves post to the plan page, with or without an open week or day in its address
  const planUrl = new RegExp(`/plans/${plan.id}(\\?.*)?$`);
  await page.route(planUrl, (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Mine");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(saveStatus(page)).toHaveText("Not saved");
  await page.unroute(planUrl);
  await comeBack(page);
  await expect(page.locator("h1")).toHaveText("Mine");

  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("This plan was changed somewhere else since you opened it")).toBeVisible();
});

test("the undo shortcut leaves text fields alone but undoes the plan elsewhere", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.locator("h1")).toHaveText("Renamed");

  await planAction(page, "Plan settings");
  const nameField = dialog(page).locator("input:not([type])");
  await nameField.pressSequentially(" again");
  const prevented = await nameField.evaluate(
    (input) => !input.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, ctrlKey: true, bubbles: true, cancelable: true }))
  );
  expect(prevented).toBe(false);
  await nameField.press("ControlOrMeta+z");
  await expect(page.locator("h1")).toHaveText("Renamed");

  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator("h1")).toHaveText("Original");
});

test("the redo shortcut redoes, and neither shortcut changes the plan behind an open dialog", async ({ page, signIn, seedPlan }) => {
  const plan = await seedPlan(await signIn(), { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  const title = page.locator("h1");

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(title).toHaveText("Renamed");

  await page.keyboard.press("Control+z");
  await expect(title).toHaveText("Original");
  // with Shift held the key is "Z"
  await page.keyboard.press("Control+Shift+Z");
  await expect(title).toHaveText("Renamed");

  await planAction(page, "Plan settings");
  await dialog(page).getByRole("button", { name: "Cancel" }).focus();
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(title).toHaveText("Renamed");
  await expect(header(page).getByRole("button", { name: "Undo" })).toBeEnabled();
});

test("a failed save keeps the edits, and Retry or the next edit saves them", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  // Saves post to the plan page, with or without an open week or day in its address
  const planUrl = new RegExp(`/plans/${plan.id}(\\?.*)?$`);
  await page.route(planUrl, (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Your changes couldn't be saved")).toBeVisible();
  await expect(saveStatus(page)).toHaveText("Not saved");
  await expect(page.locator("h1")).toHaveText("Renamed");
  expect((await dbPlan(plan.id, me)).name).toBe("Original");

  await page.unroute(planUrl);
  await page.getByRole("button", { name: "Retry" }).click();
  await waitForAutosave(page);
  await expect(page.getByText("Your changes couldn't be saved")).toHaveCount(0);
  expect((await dbPlan(plan.id, me)).name).toBe("Renamed");

  // After another failure, the next edit tries again by itself
  await page.route(planUrl, (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Offline edit");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(saveStatus(page)).toHaveText("Not saved");
  await page.unroute(planUrl);
  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Back online");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await waitForAutosave(page);
  expect((await dbPlan(plan.id, me)).name).toBe("Back online");
});

test("leaving the plan saves straight away, and Back shows the saved plan", async ({ page, signIn, seedPlan, dbPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  page.on("dialog", (d) => void d.dismiss());

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await siteHeader(page).getByRole("link", { name: "Buildweeks" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await dbPlan(plan.id, me)).name).toBe("Renamed");

  // Back shows the plan as saved, and saving again isn't a conflict
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Renamed");
  await expect(saveStatus(page)).toHaveText("Saved");
  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed again");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await waitForSave(page);
  expect((await dbPlan(plan.id, me)).name).toBe("Renamed again");
});

test("leaving with edits that couldn't be saved asks first", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { name: "Original" });
  await page.goto(`/plans/${plan.id}`);
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.type());
    void (dialogs.length === 1 ? d.dismiss() : d.accept());
  });
  await page.route(new RegExp(`/plans/${plan.id}(\\?.*)?$`), (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));

  await planAction(page, "Plan settings");
  await dialog(page).locator("input:not([type])").fill("Renamed");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(saveStatus(page)).toHaveText("Not saved");

  const allPlans = siteHeader(page).getByRole("link", { name: "Buildweeks" });
  await allPlans.click();
  await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}$`));
  await expect(page.locator("h1")).toHaveText("Renamed");

  await page.reload();
  await expect(page.locator("h1")).toHaveText("Original");
  expect(dialogs).toEqual(["confirm", "beforeunload"]);

  await allPlans.click();
  await expect(page).toHaveURL(/\/$/);
  expect(dialogs).toHaveLength(2);
});

test("an unexpected error shows a page with a way back", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  await seedPlan(me);
  // Home formats dates in the browser, so this makes it throw while rendering there
  await page.addInitScript(() => {
    Date.prototype.toLocaleDateString = () => {
      throw new Error("Simulated browser error");
    };
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByRole("link", { name: "All plans" })).toHaveAttribute("href", "/");
});
