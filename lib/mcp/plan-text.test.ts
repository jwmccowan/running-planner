import { describe, expect, it } from "vitest";
import type { Activity, Plan } from "../types";
import { formatPlan, formatWeeksContaining } from "./plan-text";

const run = (id: string, date: string, distance: number, extra: Partial<Activity> = {}): Activity =>
  ({ id, name: "Easy run", date, distance, intenseDistance: 0, type: "run", runType: "easy", ...extra }) as Activity;

const plan = (extra: Partial<Plan> = {}): Plan => ({
  id: "p1",
  name: "Spring build",
  startDate: "2026-12-07",
  weekCount: 3,
  activities: [],
  priorWeeklyDistances: [],
  priorLongestRun: null,
  blockStarts: [],
  version: 1,
  ...extra,
});

describe("formatPlan", () => {
  const withHistory = plan({
    priorWeeklyDistances: [30, 30, 30, 30],
    priorLongestRun: 10,
    blockStarts: ["2026-12-14"],
    activities: [
      run("a", "2026-12-08", 8, { status: "completed", actual: { distance: 8, intenseDistance: 0 } }),
      { id: "g", name: "Gym", date: "2026-12-09", distance: 0, intenseDistance: 0, type: "gym" },
      run("b", "2026-12-11", 10, { name: "Intervals", runType: "workout", intenseDistance: 4 }),
      run("c", "2026-12-13", 12, { name: "Long run", runType: "long" }),
      run("d", "2026-12-16", 6, { status: "missed" }),
      run("e", "2026-12-20", 14, { name: "Long run", runType: "long" }),
    ],
  });

  it("starts with the plan, its history and the thresholds", () => {
    const [header, history, thresholds] = formatPlan(withHistory).split("\n\n");
    expect(header).toBe("Spring build (id: p1): 2026-12-07 to 2026-12-27, 3 weeks, Monday to Sunday.");
    expect(history).toBe(
      "Prior weekly distances before the plan (oldest first): 30, 30, 30, 30 km. " +
        "Longest run in the 6 weeks before the plan: 10 km."
    );
    expect(thresholds).toBe(
      "Thresholds (app defaults and rules of thumb, not advice): acute distance should be within 0.8–1.3× chronic " +
        "distance (the average of the previous 4 weeks); above 1.3× a week is a big step, and above 1.4× a much bigger " +
        "step (below the range is usually a down week or a taper); at least 80% of distance easy, flagged below 70%; a " +
        "run more than 10% longer than the longest run in the previous 6 weeks is a big step, more than 30% a much " +
        "bigger step, and 1 km or less is never flagged; races aren't flagged. Done runs count the distance actually " +
        "run; missed runs and gym sessions don't count toward any of these. \"As planned\" compares with the 4-week " +
        "average if every earlier run had gone to plan, to show the effect of missed or shorter runs. Describe big " +
        "steps as the change they are, with the distance that fits, not as a danger."
    );
  });

  it("shows each week's load and activities, with status and long-run flags", () => {
    const weeks = formatPlan(withHistory).split("\n\n").slice(3);
    expect(weeks[0]).toBe(
      [
        "Week 1 (2026-12-07 to 2026-12-13):",
        "- Distance: 30 km. Chronic 30 km (4 wks), ideal range 24–39 km (+0% on 4-week average): inside your range.",
        "- Ran: 8 of 30 km planned.",
        "- Easy: 87% (4 km intense). Longest run: 12 km, +20% on the longest in the previous 6 weeks (10 km): a big step; 11 km keeps it within 10%.",
        "- Activities:",
        "  - Tue 2026-12-08: Easy run (id: a), 8 km, easy, done",
        "  - Wed 2026-12-09: Gym (id: g), gym",
        "  - Fri 2026-12-11: Intervals (id: b), 10 km (4 km intense), workout",
        "  - Sun 2026-12-13: Long run (id: c), 12 km, long, ▲ +20% on the longest in the previous 6 weeks (10 km): a big step; 11 km keeps it within 10%",
      ].join("\n")
    );
    expect(weeks[1]).toBe(
      [
        "Week 2 (2026-12-14 to 2026-12-20), a new block starts:",
        "- Distance: 14 km, -53% on last week. Chronic 30 km (4 wks), ideal range 24–39 km (-53% on 4-week average): below your range.",
        "- Ran: 0 of 20 km planned.",
        "- Easy: 100%. Longest run: 14 km, +17% on the longest in the previous 6 weeks (12 km): a big step; 13 km keeps it within 10%.",
        "- Activities:",
        "  - Wed 2026-12-16: Easy run (id: d), 6 km, easy, missed",
        "  - Sun 2026-12-20: Long run (id: e), 14 km, long, ▲ +17% on the longest in the previous 6 weeks (12 km): a big step; 13 km keeps it within 10%",
      ].join("\n")
    );
    expect(weeks[2]).toBe(
      [
        "Week 3 (2026-12-21 to 2026-12-27):",
        "- Distance: 0 km, -100% on last week. Chronic 26 km (4 wks), ideal range 20.8–33.8 km (-100% on 4-week average): below your range.",
        "- No activities.",
      ].join("\n")
    );
  });

  it("quotes an activity's notes", () => {
    const text = formatPlan(plan({ activities: [run("a", "2026-12-08", 8, { notes: 'Felt "heavy",\ncalf tight' })] }));
    expect(text).toContain('  - Tue 2026-12-08: Easy run (id: a), 8 km, easy, notes: "Felt \\"heavy\\",\\ncalf tight"');
  });

  it("shows what was run when it differs from the plan, and counts it", () => {
    const text = formatPlan(
      plan({
        activities: [
          run("a", "2026-12-08", 8, { status: "completed", actual: { distance: 7, intenseDistance: 2 } }),
          run("b", "2026-12-10", 6, { status: "completed", actual: { distance: 6, intenseDistance: 0 } }),
        ],
      })
    );
    expect(text).toContain("- Distance: 13 km. No earlier weeks, so no chronic distance or ideal range.\n- Ran: 13 of 14 km planned.");
    expect(text).toContain("  - Tue 2026-12-08: Easy run (id: a), 8 km, easy, done, ran 7 km (2 km intense)");
    expect(text).toContain("  - Thu 2026-12-10: Easy run (id: b), 6 km, easy, done\n");
  });

  it("says when there's no history to compare against", () => {
    const text = formatPlan(plan({ activities: [run("a", "2026-12-08", 8)] }));
    expect(text).toContain("No prior weekly distances. No longest run before the plan.");
    expect(text).toContain("- Distance: 8 km. No earlier weeks, so no chronic distance or ideal range.");
  });

  it("shows only the weeks overlapping from and to, with stats from the whole plan", () => {
    const text = formatPlan(withHistory, { from: "2026-12-15", to: "2026-12-15" });
    expect(text).not.toContain("Week 1 ");
    expect(text).toContain("Week 2 (2026-12-14 to 2026-12-20), a new block starts:");
    expect(text).toContain("-53% on last week");
    expect(text).not.toContain("Week 3 ");
  });

  it("says so when no weeks are in the range", () => {
    expect(formatPlan(withHistory, { from: "2027-06-01" })).toContain("No weeks in that date range.");
  });
});

describe("formatWeeksContaining", () => {
  it("shows only the weeks containing the dates, without the plan header", () => {
    const text = formatWeeksContaining(
      plan({ activities: [run("a", "2026-12-08", 8), run("b", "2026-12-24", 10)] }),
      ["2026-12-24", "2026-12-08"]
    );
    const weeks = text.split("\n\n");
    expect(weeks.map((w) => w.split("\n")[0])).toEqual([
      "Week 1 (2026-12-07 to 2026-12-13):",
      "Week 3 (2026-12-21 to 2026-12-27):",
    ]);
    expect(text).toContain("Easy run (id: b), 10 km, easy");
  });
});
