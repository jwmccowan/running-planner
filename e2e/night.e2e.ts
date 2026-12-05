import { dialog, expect, planAction, run, test } from "./support/fixtures";

// Night follows the system setting: the same colour roles with their dark values (DESIGN.md)
test.describe("with the system in dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("pages, runs, dialogs and the brand use Night colours", async ({ page, signIn, seedPlan }) => {
    await page.goto("/sign-in");
    await expect(page.locator("meta[name=color-scheme]")).toHaveAttribute("content", "light dark");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(24, 24, 27)");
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
    await expect(page.locator('[data-activity="a2"]')).toHaveCSS("background-color", "rgb(24, 24, 27)");

    // Raised above the page by lightness, over a dark scrim rather than a light one
    await planAction(page, "Plan settings");
    await expect(dialog(page)).toHaveCSS("background-color", "rgb(31, 31, 35)");
    const backdrop = await dialog(page).evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor);
    expect(backdrop).toBe("rgba(0, 0, 0, 0.6)");
  });
});

test("with the system in light mode, pages use Day colours", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toHaveCSS("background-color", "rgb(201, 239, 44)");
});
