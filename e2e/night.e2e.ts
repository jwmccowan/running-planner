import { dialog, expect, test, planAction } from "./support/fixtures";

// Night follows the system setting: the same colour roles with their dark values
test.describe("with the system in dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("pages, dialogs and the brand use Night colours", async ({ page, signIn, seedPlan }) => {
    await page.goto("/sign-in");
    await expect(page.locator("meta[name=color-scheme]")).toHaveAttribute("content", "light dark");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(24, 24, 27)");
    await expect(page.locator("body")).toHaveCSS("color", "rgb(250, 250, 250)");
    // Volt stays volt, with ink on it
    await expect(page.getByRole("button", { name: "Sign in with Google" })).toHaveCSS("background-color", "rgb(212, 245, 74)");

    const me = await signIn();
    const plan = await seedPlan(me);
    await page.goto(`/plans/${plan.id}`);
    await planAction(page, "Plan settings");
    // Raised above the page by lightness, over a dark scrim rather than a light one
    await expect(dialog(page)).toHaveCSS("background-color", "rgb(32, 32, 36)");
    const backdrop = await dialog(page).evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor);
    expect(backdrop).toBe("rgba(0, 0, 0, 0.6)");
  });
});

test("with the system in light mode, pages use Day colours", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toHaveCSS("background-color", "rgb(201, 239, 44)");
});
