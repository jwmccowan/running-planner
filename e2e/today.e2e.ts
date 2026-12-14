import type { Page } from "@playwright/test";
import { day, expect, header, phoneSheet, run, sheet, stat, test, waitForSave, week } from "./support/fixtures";

const chart = (page: Page) => page.locator("[data-load-chart]");
const card = (page: Page, name: string) => page.locator(`[data-today-card="${name}"]:visible`);

test.describe("a plan that's under way", () => {
  // Thursday of week 2 of a plan starting 2026-12-07
  test.use({ today: "2026-12-17" });

  test("a page left open overnight moves today on when you come back to it", async ({ page, signIn, seedPlan }) => {
    const plan = await seedPlan(await signIn(), { weekCount: 8 });
    await page.goto(`/plans/${plan.id}`);
    await expect(day(page, "2026-12-17")).toHaveAttribute("aria-current", "date");

    await page.clock.setSystemTime(new Date("2026-12-18T12:00:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(day(page, "2026-12-18")).toHaveAttribute("aria-current", "date");
    await expect(day(page, "2026-12-17")).not.toHaveAttribute("aria-current");
  });

  test("home leads with this week: what's been run and what's on today, or next", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      name: "Winter build",
      weekCount: 8,
      activities: [
        run("tue", "2026-12-15", 8, { status: "completed", actual: { distance: 7, intenseDistance: 0 } }),
        run("thu", "2026-12-17", 6),
        run("sun", "2026-12-20", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto("/");

    const thisWeek = page.locator("[data-this-week]");
    await expect(thisWeek).toContainText("This week");
    await expect(thisWeek).toContainText("Week 2 of 8 · Winter build");
    await expect(thisWeek).toContainText("7 of 28 km");
    await expect(thisWeek).toContainText("Today: Easy 6 km");
    // a plan under way opens at Today, from the card and from the list
    await expect(thisWeek).toHaveAttribute("href", `/plans/${plan.id}/today`);
    await expect(page.getByRole("listitem").getByRole("link")).toHaveAttribute("href", `/plans/${plan.id}/today`);
  });

  test("with nothing on today, home shows the next run", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    await seedPlan(me, { activities: [run("sat", "2026-12-19", 5, { runType: "race", name: "Parkrun", intenseDistance: 5 })] });
    await page.goto("/");
    await expect(page.locator("[data-this-week]")).toContainText("Next: Sat 19 · Parkrun 5 km");
  });

  test("Today logs a run to plan, and catches up on the days not logged yet, which stay put", async ({ page, signIn, seedPlan, dbPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      weekCount: 8,
      activities: [
        run("mon", "2026-12-14", 5),
        run("tue", "2026-12-15", 8),
        run("tue-pm", "2026-12-15", 4, { name: "Easy, evening" }),
        { id: "gym", name: "Gym", date: "2026-12-16", type: "gym" },
        run("old", "2026-12-08", 6, { status: "completed" }),
        run("thu", "2026-12-17", 6),
        run("sun", "2026-12-20", 14, { runType: "long", name: "Long run" }),
      ],
    });
    await page.goto(`/plans/${plan.id}/today`);

    await expect(page.getByRole("heading", { name: "Thursday, Dec 17" })).toBeVisible();
    await expect(page.getByText("Week 2 of 8")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");

    // Only the first Log… on the page is volt: today's run
    const logToday = card(page, "today").getByRole("button", { name: "Easy, Thu, Dec 17: log" });
    await expect(logToday).toHaveClass(/bg-volt/);
    await expect(card(page, "not-logged").getByRole("button", { name: "Easy, Mon, Dec 14: log" })).not.toHaveClass(/bg-volt/);

    // Log…, Log: done as planned, and focus comes back to the row's button, now Adjust
    await logToday.click();
    const log = page.getByRole("dialog", { name: "Easy" });
    await expect(log).toHaveAccessibleDescription("Thu, Dec 17 · planned 6 km");
    await expect(log.getByRole("radio", { name: "Done" })).toBeChecked();
    await expect(log.getByLabel("Ran (km)")).toHaveValue("6");
    await expect(log).toContainText("As planned");
    await log.getByRole("button", { name: "Log", exact: true }).click();
    await expect(log).toHaveCount(0);
    const adjustToday = card(page, "today").getByRole("button", { name: "Easy, Thu, Dec 17: adjust" });
    await expect(adjustToday).toBeFocused();
    await expect(card(page, "today").locator("[data-logged-tick]")).toHaveCount(1);
    // with today logged, the oldest run not logged gets the volt Log…
    await expect(card(page, "not-logged").getByRole("button", { name: "Easy, Mon, Dec 14: log" })).toHaveClass(/bg-volt/);

    // Not logged yet: by day, oldest first, up to 3 days. A logged run (Dec 8) isn't there
    const days = card(page, "not-logged").locator("[data-backlog-day]");
    await expect(days).toHaveCount(3);
    await expect(days.nth(0)).toHaveAttribute("data-backlog-day", "2026-12-14");
    await expect(days.nth(1).getByRole("heading")).toHaveText("Tue, Dec 15");
    await expect(days.nth(1).locator("[data-log-row]")).toHaveCount(2);
    await expect(card(page, "not-logged")).not.toContainText("Dec 8");

    // Logging one keeps it where it was, with Adjust
    await card(page, "not-logged").getByRole("button", { name: "Easy, Mon, Dec 14: log" }).click();
    await page.getByRole("dialog", { name: "Easy" }).getByRole("radio", { name: "Missed" }).check();
    await expect(page.getByRole("dialog", { name: "Easy" }).getByLabel("Ran (km)")).toHaveCount(0);
    await page.getByRole("dialog", { name: "Easy" }).getByRole("button", { name: "Log", exact: true }).click();
    await expect(days.nth(0)).toHaveAttribute("data-backlog-day", "2026-12-14");
    await expect(days.nth(0)).toContainText("missed");
    await expect(card(page, "not-logged").getByRole("button", { name: "Easy, Mon, Dec 14: adjust" })).toBeVisible();

    // Tapping the run opens the same dialog. Gym has no distance
    await card(page, "not-logged").getByRole("button", { name: /^Gym\. Log$/ }).click();
    const gym = page.getByRole("dialog", { name: "Gym" });
    await expect(gym).toHaveAccessibleDescription("Wed, Dec 16 · gym");
    await expect(gym.getByLabel("Ran (km)")).toHaveCount(0);
    await gym.getByRole("button", { name: "Log", exact: true }).click();
    await card(page, "not-logged").getByRole("button", { name: "Easy, Tue, Dec 15: log" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Log", exact: true }).click();
    await card(page, "not-logged").getByRole("button", { name: "Easy, evening, Tue, Dec 15: log" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Log", exact: true }).click();
    await expect(days).toHaveCount(3);
    await expect(card(page, "not-logged")).toContainText("Everything before today is logged.");
    await expect(card(page, "next")).toContainText("Sun, Dec 20");

    // On a laptop this week's sheet sits beside it, and follows the logging
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(stat(sheet(page), "ran")).toContainText("Ran18 kmof 37 km planned");

    await waitForSave(page);
    const saved = await dbPlan(plan.id, me);
    expect(Object.fromEntries(saved.activities.map((a) => [a.id, a.status]))).toEqual({
      mon: "missed",
      tue: "completed",
      "tue-pm": "completed",
      gym: "completed",
      old: "completed",
      thu: "completed",
      sun: undefined,
    });

    // Leaving Today and coming back, what's logged has gone from Not logged yet
    await page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Plan" }).click();
    await page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" }).click();
    await expect(card(page, "not-logged").locator("[data-backlog-day]")).toHaveCount(0);
    await expect(card(page, "not-logged")).toContainText("Everything before today is logged.");
  });

  test("the log dialog records a different distance and notes, and Adjust and Undo log change it", async ({ page, signIn, seedPlan, dbPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      weekCount: 8,
      activities: [
        run("sun", "2026-12-13", 18, { runType: "long", name: "Long run", notes: "Hilly loop" }),
        run("wed", "2026-12-16", 10, { runType: "workout", name: "6 × 1 km", intenseDistance: 6 }),
        run("d1", "2026-12-09", 5),
        run("d2", "2026-12-10", 5),
        run("d3", "2026-12-11", 5),
      ],
    });
    await page.goto(`/plans/${plan.id}/today`);
    await expect(card(page, "not-logged")).toContainText("2 more days not logged");

    // Nothing today, so the oldest run's Log… is the volt one
    await expect(card(page, "not-logged").getByRole("button", { name: "Easy, Wed, Dec 9: log" })).toHaveClass(/bg-volt/);
    for (const name of ["Easy, Wed, Dec 9: log", "Easy, Thu, Dec 10: log"]) {
      await card(page, "not-logged").getByRole("button", { name }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Log", exact: true }).click();
    }
    // the days logged stay, and the next days come into view below them
    await expect(card(page, "not-logged").locator("[data-backlog-day]")).toHaveCount(5);
    await expect(card(page, "not-logged")).not.toContainText("more days not logged");
    // notes show under the run
    await expect(card(page, "not-logged")).toContainText("Hilly loop");

    await card(page, "not-logged").getByRole("button", { name: "Long run, Sun, Dec 13: log" }).click();
    const log = page.getByRole("dialog", { name: "Long run" });
    await expect(log.getByLabel("Intense (km)")).toHaveCount(0);
    await expect(log.getByLabel("Notes")).toHaveValue("Hilly loop");
    await log.getByLabel("Ran (km)").fill("16");
    await expect(log).toContainText("2 km under plan");
    await log.getByLabel("Ran (km)").fill("19");
    await expect(log).toContainText("1 km over plan");
    await log.getByLabel("Ran (km)").fill("16");
    await log.getByLabel("Notes").fill("Hilly loop. Cut short, calf tight");
    await log.getByRole("button", { name: "Log", exact: true }).click();

    const row = card(page, "not-logged").locator('[data-log-row="sun"]');
    await expect(row.getByRole("button", { name: /^Long run, 16 km, 18 km planned, done/ })).toBeVisible();
    await expect(row).toContainText("Cut short, calf tight");

    // A workout has intense distance too, and the same checks as the day editor
    await card(page, "not-logged").getByRole("button", { name: "6 × 1 km, Wed, Dec 16: log" }).click();
    const workout = page.getByRole("dialog", { name: "6 × 1 km" });
    await expect(workout.getByLabel("Intense (km)")).toHaveValue("6");
    await workout.getByLabel("Ran (km)").fill("5");
    await expect(workout).toContainText("Intense distance run can't be more than the distance run");
    await expect(workout.getByRole("button", { name: "Log", exact: true })).toBeDisabled();
    await workout.getByLabel("Intense (km)").fill("3");
    await workout.getByRole("button", { name: "Log", exact: true }).click();

    // Adjust reopens it, with what was run; Save changes it
    await row.getByRole("button", { name: "Long run, Sun, Dec 13: adjust" }).click();
    await expect(log.getByLabel("Ran (km)")).toHaveValue("16");
    await log.getByLabel("Ran (km)").fill("17");
    await log.getByRole("button", { name: "Save" }).click();

    await waitForSave(page);
    let saved = await dbPlan(plan.id, me);
    const find = (id: string) => saved.activities.find((a) => a.id === id)!;
    expect(find("sun")).toMatchObject({
      status: "completed",
      distance: 18,
      actual: { distance: 17, intenseDistance: 0 },
      notes: "Hilly loop. Cut short, calf tight",
    });
    expect(find("wed")).toMatchObject({ distance: 10, intenseDistance: 6, actual: { distance: 5, intenseDistance: 3 } });

    // Undo log puts it back to planned; the plan's Undo brings the log back
    await row.getByRole("button", { name: "Long run, Sun, Dec 13: adjust" }).click();
    await log.getByRole("button", { name: "Undo log" }).click();
    await expect(row.getByRole("button", { name: "Long run, Sun, Dec 13: log" })).toBeVisible();
    await header(page).getByRole("button", { name: "Undo" }).click();
    await expect(row.getByRole("button", { name: "Long run, Sun, Dec 13: adjust" })).toBeVisible();
    await header(page).getByRole("button", { name: "Redo" }).click();
    await expect(row.getByRole("button", { name: "Long run, Sun, Dec 13: log" })).toBeVisible();

    await waitForSave(page);
    saved = await dbPlan(plan.id, me);
    expect(find("sun").status).toBeUndefined();
    expect(find("sun")).not.toHaveProperty("actual");
  });

  test("Next links to its week in the plan", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, {
      weekCount: 20,
      activities: [run("thu", "2026-12-17", 6, { status: "completed" }), run("tue", "2026-12-22", 8)],
    });
    // Visit Plan first, so it's coming back to it that opens at the week
    await page.goto(`/plans/${plan.id}`);
    await page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" }).click();

    await card(page, "next").getByRole("link", { name: "Easy, 8 km, Tue, Dec 22: week 3 in the plan" }).click();
    await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}\\?week=3$`));
    await expect(page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Plan" })).toHaveAttribute("aria-current", "page");
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-21");
    await expect(sheet(page)).toContainText("8 km");
    await expect(week(page, "2026-12-21")).toBeInViewport();
  });

  test("the Plan tab marks today and the current week, and opens at it", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { weekCount: 20, activities: [run("thu", "2026-12-17", 8)] });
    await page.goto(`/plans/${plan.id}`);

    const current = page.locator("[data-current-week]:visible");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("data-week-start", "2026-12-14");
    await expect(current).toContainText("This week");
    await expect(current).toBeInViewport();
    // this week is open beside the calendar
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(sheet(page)).toContainText("This week");

    const today = page.locator('[data-calendar] [aria-current="date"]');
    await expect(today).toHaveCount(1);
    await expect(today).toHaveAttribute("data-date", "2026-12-17");
    await expect(chart(page).locator("[data-chart-this-week]")).toHaveCount(1);
  });

  test("the week panel steps through the weeks, keeps its week across tabs, and goes back to this week", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { weekCount: 20, activities: [run("thu", "2026-12-17", 8)] });
    await page.goto(`/plans/${plan.id}`);
    const tabs = page.getByRole("navigation", { name: "Plan tabs" });

    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(sheet(page).getByRole("button", { name: "This week" })).toHaveCount(0);
    await sheet(page).getByRole("button", { name: "Previous week" }).click();
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
    await expect(page).toHaveURL(/\?week=1$/);
    await expect(sheet(page).getByRole("button", { name: "Previous week" })).toBeDisabled();

    // the calendar follows the panel to a week out of view
    for (let i = 0; i < 11; i++) await sheet(page).getByRole("button", { name: "Next week" }).click();
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2027-02-22");
    await expect(week(page, "2027-02-22")).toBeInViewport();

    await tabs.getByRole("link", { name: "Insights" }).click();
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2027-02-22");
    await tabs.getByRole("link", { name: "Today" }).click();
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2027-02-22");

    await sheet(page).getByRole("button", { name: "This week" }).click();
    await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-14");
    await expect(page).toHaveURL(/\/today\?week=2$/);
  });

  test("in its first week, the chart stays in view", async ({ page, signIn, seedPlan }) => {
    const me = await signIn();
    const plan = await seedPlan(me, { startDate: "2026-12-14" });
    await page.goto(`/plans/${plan.id}`);

    await expect(week(page, "2026-12-14")).toContainText("This week");
    await expect(chart(page)).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("Today shows this week as a card, which opens the week", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, {
        weekCount: 6,
        priorWeeklyDistances: [20, 20, 20, 20],
        activities: [run("thu", "2026-12-17", 6), run("sun", "2026-12-20", 12, { runType: "long", name: "Long run" })],
      });
      await page.goto(`/plans/${plan.id}/today`);

      await expect(card(page, "this-week")).toContainText("This week · Dec 14 – Dec 20");
      await expect(card(page, "this-week")).toContainText("0 kmran of 18 km planned");
      await expect(card(page, "this-week").getByRole("listitem", { name: "Thu: Easy, 6 km" })).toBeVisible();
      await card(page, "this-week").getByRole("button", { name: "Open week" }).click();
      await expect(phoneSheet(page)).toBeVisible();
      await expect(page).toHaveURL(/\/today\?week=2$/);
      // stepping to another week keeps one history entry, so Back still closes the sheet
      await phoneSheet(page).getByRole("button", { name: "Next week" }).click();
      await expect(phoneSheet(page).locator("[data-week-sheet]")).toHaveAttribute("data-week-sheet", "2026-12-21");
      await expect(page).toHaveURL(/\/today\?week=3$/);
      await page.goBack();
      await expect(phoneSheet(page)).toBeHidden();
    });

    test("Log… opens the log dialog as a sheet from the bottom", async ({ page, signIn, seedPlan, dbPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, { weekCount: 6, activities: [run("thu", "2026-12-17", 6)] });
      await page.goto(`/plans/${plan.id}/today`);

      await card(page, "today").getByRole("button", { name: "Easy, Thu, Dec 17: log" }).click();
      const log = page.getByRole("dialog", { name: "Easy" });
      await expect(log).toBeVisible();
      const box = (await log.boundingBox())!;
      expect(box.x).toBe(0);
      expect(box.width).toBe(390);
      expect(Math.round(box.y + box.height)).toBe(844);

      await log.getByLabel("Ran (km)").fill("7");
      await log.getByLabel("Notes").fill("Felt easy");
      await log.getByRole("button", { name: "Log", exact: true }).click();
      await expect(card(page, "today").getByRole("button", { name: /^Easy, 7 km, 6 km planned, done/ })).toBeVisible();
      await expect(card(page, "today")).toContainText("Felt easy");

      await waitForSave(page);
      const saved = await dbPlan(plan.id, me);
      expect(saved.activities[0]).toMatchObject({ status: "completed", actual: { distance: 7 }, notes: "Felt easy" });
    });

    test("Next opens its week's sheet over the plan", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, { weekCount: 6, activities: [run("tue", "2026-12-22", 8)] });
      await page.goto(`/plans/${plan.id}/today`);

      await card(page, "next").getByRole("link", { name: /week 3 in the plan/ }).click();
      await expect(page).toHaveURL(new RegExp(`/plans/${plan.id}\\?week=3$`));
      await expect(phoneSheet(page)).toBeVisible();
      await expect(phoneSheet(page)).toContainText("Dec 21 – Dec 27");
      await expect(phoneSheet(page)).toContainText("8 km");
    });

    test("the Plan tab marks the current week and today's run", async ({ page, signIn, seedPlan }) => {
      const me = await signIn();
      const plan = await seedPlan(me, { weekCount: 6, activities: [run("thu", "2026-12-17", 6)] });
      await page.goto(`/plans/${plan.id}`);

      const thisWeek = page.locator('[data-mobile-week="2026-12-14"]');
      await expect(thisWeek).toHaveAttribute("data-current-week", "true");
      await expect(thisWeek).toContainText("This week");
      await expect(thisWeek).toContainText("Today");
      await expect(thisWeek).toBeInViewport();
    });
  });
});

test("a plan that hasn't started opens at the top with nothing marked, and Today says when it starts", async ({ page, signIn, seedPlan }) => {
  const me = await signIn();
  const plan = await seedPlan(me); // starts 2026-12-07; the tests' date is 2026-11-30
  await page.goto(`/plans/${plan.id}`);

  await expect(chart(page)).toBeInViewport();
  await expect(page.locator("[data-current-week]")).toHaveCount(0);
  await expect(page.locator('[aria-current="date"]')).toHaveCount(0);

  await page.getByRole("navigation", { name: "Plan tabs" }).getByRole("link", { name: "Today" }).click();
  await expect(page.getByText("The plan starts Mon, Dec 7, 2026, in 7 days")).toBeVisible();
  await expect(sheet(page)).toHaveAttribute("data-week-sheet", "2026-12-07");
});
