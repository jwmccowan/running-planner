import { accountMenuButton, expect, test } from "./support/fixtures";

test("logged-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();

  await page.goto("/plans/anything");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("a new user sees an empty home page, with their email in the account menu", async ({ page, signIn }) => {
  const me = await signIn();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Plan your training, week by week" })).toBeVisible();
  await accountMenuButton(page).click();
  await expect(page.getByText(me.email)).toBeVisible();
});

test("signed-in users are sent home from the sign-in page", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/$/);
});

test("you only see and open your own plans", async ({ page, signIn, seedPlan }) => {
  const alice = await signIn();
  const bob = await signIn();
  const alicePlan = await seedPlan(alice, { name: "Alice's plan" });
  await seedPlan(bob, { name: "Bob's plan" });

  // signed in as Bob (the last signIn). In the list: the server renders home with its own (real) date, so until
  // the page hydrates with the test's date, a plan on the seeded dates can also have a This week card
  await page.goto("/");
  await expect(page.getByRole("listitem").getByRole("link", { name: /Bob's plan/ })).toBeVisible();
  await expect(page.getByText("Alice's plan")).toHaveCount(0);

  const response = await page.goto(`/plans/${alicePlan.id}`);
  expect(response?.status()).toBe(404);
});

test("at the plan limit, home says so instead of offering New plan", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  await seedPlan(me, { name: "One" });
  await seedPlan(me, { name: "Two" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "+ New plan" })).toHaveCount(0);
  await expect(page.getByText("2 of 2 plans, the most for now. Delete one to start another.")).toBeVisible();
});

test("signing out ends the session", async ({ page, signIn }) => {
  await signIn();
  await page.goto("/");
  await accountMenuButton(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("signed out, going home goes straight to sign-in without showing a blank home page first", async ({ page }) => {
  await page.goto("/help");
  const visited: string[] = [];
  page.on("framenavigated", (frame) => visited.push(new URL(frame.url()).pathname));

  await page.getByRole("banner").getByRole("link", { name: "Buildweeks" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  // Next's router replaces /help's history entry as it hydrates, which Playwright reports as a navigation
  // when it lands after goto returns. That's the page we started on, not a blank home page.
  expect(visited.filter((path) => path !== "/help")).toEqual(["/sign-in"]);
});
