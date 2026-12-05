import type { Page } from "@playwright/test";
import { accountMenuButton, dialog, expect, planAction, run, test } from "./support/fixtures";

const NIGHT_PAGE = "rgb(24, 24, 27)";
const DAY_PAGE = "rgb(255, 255, 255)";

async function chooseAppearance(page: Page, name: "Auto" | "Day" | "Night") {
  await accountMenuButton(page).click();
  const option = page.getByRole("group", { name: "Appearance" }).getByRole("button", { name });
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
}

// Night follows the system setting by default: the same colour roles with their dark values (DESIGN.md)
test.describe("with the system in dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("pages, runs, dialogs and the brand use Night colours", async ({ page, signIn, seedPlan }) => {
    await page.goto("/sign-in");
    await expect(page.locator("meta[name=color-scheme]")).toHaveAttribute("content", "light dark");
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);
    await expect(page.locator("body")).toHaveCSS("color", "rgb(250, 250, 250)");
    // Volt stays volt, with dark ink on it
    const signInButton = page.getByRole("button", { name: "Sign in with Google" });
    await expect(signInButton).toHaveCSS("background-color", "rgb(201, 239, 44)");
    await expect(signInButton).toHaveCSS("color", "rgb(24, 24, 27)");

    const me = await signIn();
    const plan = await seedPlan(me, {
      activities: [run("a1", "2026-12-08", 6, { status: "completed" }), run("a2", "2026-12-10", 8)],
    });
    await page.goto(`/plans/${plan.id}`);
    // A done run keeps its type's hue, tinted into the dark page; a planned one is the page with a coloured edge
    const done = page.locator('[data-activity="a1"]');
    await expect(done).toHaveCSS("background-color", "rgb(37, 51, 66)");
    await expect(done).toHaveCSS("border-left-color", "rgb(94, 172, 235)");
    await expect(page.locator('[data-activity="a2"]')).toHaveCSS("background-color", NIGHT_PAGE);

    // Raised above the page by lightness, over a dark scrim rather than a light one
    await planAction(page, "Plan settings");
    await expect(dialog(page)).toHaveCSS("background-color", "rgb(31, 31, 35)");
    const backdrop = await dialog(page).evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor);
    expect(backdrop).toBe("rgba(0, 0, 0, 0.6)");
  });

  test("Day overrides the system on this device, and Auto follows it again", async ({ page, signIn }) => {
    await signIn();
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);

    await chooseAppearance(page, "Day");
    await expect(page.locator("body")).toHaveCSS("background-color", DAY_PAGE);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    // The browser bar follows the choice, not the system
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", "#ffffff");

    await page.goto("/account");
    await expect(page.locator("body")).toHaveCSS("background-color", DAY_PAGE);

    await chooseAppearance(page, "Auto");
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);
    await page.reload();
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);
  });
});

test.describe("with the system in light mode", () => {
  test("pages use Day colours", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.locator("body")).toHaveCSS("background-color", DAY_PAGE);
    await expect(page.getByRole("button", { name: "Sign in with Google" })).toHaveCSS("background-color", "rgb(201, 239, 44)");
  });

  test("Night is remembered on this device and applied before the page paints", async ({ page, signIn }) => {
    await signIn();
    await page.goto("/");
    await chooseAppearance(page, "Night");
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);

    // Record the mode as the body starts, before anything can paint, so a reload doesn't flash white
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (!document.body) return;
        (window as unknown as { themeAtBody?: string }).themeAtBody = document.documentElement.dataset.theme;
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.reload();
    expect(await page.evaluate(() => (window as unknown as { themeAtBody?: string }).themeAtBody)).toBe("night");
    await expect(page.locator("body")).toHaveCSS("background-color", NIGHT_PAGE);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

    await accountMenuButton(page).click();
    await expect(page.getByRole("group", { name: "Appearance" }).getByRole("button", { name: "Night" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
