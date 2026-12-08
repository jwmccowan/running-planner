import { config } from "../lib/config";
import { dialog, expect, openWeek, run, sheet, stat, test } from "./support/fixtures";
import { e2e } from "./support/env";

test("new users get an introduction and a button to create their first plan", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Plan your training, week by week" })).toBeVisible();
  await page.getByRole("button", { name: "Create your first plan" }).click();
  await expect(dialog(page).getByRole("heading", { name: "New plan" })).toBeVisible();
});

test("the help page is public, says it isn't advice, and uses the configured thresholds", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByText("They aren't medical or coaching advice")).toBeVisible();
  await expect(page.locator("#range")).toContainText(`${config.acuteRangeLow}–${config.acuteRangeHigh}× your chronic distance`);
  await expect(page.locator("#chronic")).toContainText(`previous ${config.chronicWeeks} weeks`);
  await expect(page.locator("#easy")).toContainText(`${config.easyTargetPercent}% by default`);
  await expect(page.locator("#blocks")).toContainText("Use Edit blocks to add");
  await expect(page.locator("#prior-weeks")).toContainText("Add them from Prior weeks on the plan page");
  await expect(page.locator("#long-run")).toContainText(
    `${config.longRunLookbackWeeks} weeks before it. A run more than ${config.longRunWarningPercent}% longer is a big step, with an amber ▲, and more than ${config.longRunAlertPercent}% a much bigger step, with a red one`
  );
});

test("the week panel's help link opens the help page in a new tab", async ({ page, context, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me, { priorWeeklyDistances: [20, 20, 20, 20], activities: [run("a", "2026-12-08", 20)] });
  await page.goto(`/plans/${plan.id}`);
  await openWeek(page, "2026-12-07");

  const link = sheet(page).getByRole("link", { name: "What these mean" });
  await expect(link).toHaveAttribute("target", "_blank");
  const [helpTab] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await expect(helpTab).toHaveURL(/\/help#acute$/);
  await expect(helpTab.locator("#acute")).toBeInViewport();
  // the plan page stays put, with the week still open
  await expect(stat(sheet(page), "acute")).toContainText("of 20 km");

  await expect(page.getByRole("link", { name: "How it works" })).toHaveAttribute("target", "_blank");
});

test("the help page explains connecting Claude in collapsed sections with this app's MCP URL", async ({ page }) => {
  await page.goto("/help");
  const section = page.locator("#claude");
  await expect(section.getByRole("heading", { name: "Using Buildweeks with Claude" })).toBeVisible();

  const command = section.getByText(`claude mcp add --transport http buildweeks ${e2e.baseURL}/mcp`);
  await expect(command).toBeHidden();
  await section.getByText("Connect from Claude Code").click();
  await expect(command).toBeVisible();

  // Each way to connect shows the URL in its own section
  for (const title of ["Connect from claude.ai or Claude Desktop", "Connect from another app"]) {
    const disclosure = section.locator("details", { hasText: title });
    await disclosure.getByText(title).click();
    await expect(disclosure.getByText(`${e2e.baseURL}/mcp`, { exact: true })).toBeVisible();
  }
});
