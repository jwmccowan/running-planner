import { describe, expect, it } from "vitest";
import { planSchema, planSettingsSchema } from "./plan-schema";
import { seedPlan } from "./seed-data";

describe("planSchema", () => {
  it("accepts the seed plan as it is", () => {
    expect(planSchema.parse(seedPlan)).toEqual(seedPlan);
  });

  it("drops fields a plan doesn't have", () => {
    const parsed = planSchema.parse({ ...seedPlan, owner: "someone-else" });
    expect(parsed).not.toHaveProperty("owner");
  });

  it("drops a distance sent with a gym session, as a tab opened before they lost theirs would", () => {
    const gym = { id: "g", name: "Gym", date: "2026-12-08", type: "gym", distance: 0, intenseDistance: 0 };
    expect(planSchema.parse({ ...seedPlan, activities: [gym] }).activities).toEqual([
      { id: "g", name: "Gym", date: "2026-12-08", type: "gym" },
    ]);
  });

  it("rejects a plan of the wrong shape", () => {
    const [first] = seedPlan.activities;
    const wrong = [
      { ...seedPlan, activities: "none" },
      { ...seedPlan, priorWeeklyDistances: "40,45" },
      { ...seedPlan, version: undefined },
      { ...seedPlan, activities: [{ ...first, distance: "6" }] },
      { ...seedPlan, activities: [{ ...first, distance: Number.POSITIVE_INFINITY }] },
      { ...seedPlan, activities: [{ ...first, type: "swim" }] },
      { ...seedPlan, activities: [{ type: "run", runType: "sprint" }] },
    ];
    for (const plan of wrong) expect(planSchema.safeParse(plan).success).toBe(false);
  });

  it("rejects dates that don't exist", () => {
    const [first] = seedPlan.activities;
    expect(planSchema.safeParse({ ...seedPlan, activities: [{ ...first, date: "2026-11-31" }] }).success).toBe(false);
    expect(planSchema.safeParse({ ...seedPlan, blockStarts: ["2027-02-29"] }).success).toBe(false);
  });
});

describe("planSettingsSchema", () => {
  it("accepts settings and rejects a start date that doesn't exist", () => {
    expect(planSettingsSchema.safeParse({ name: "Spring", startDate: "2026-12-07", weekCount: 16 }).success).toBe(true);
    expect(planSettingsSchema.safeParse({ name: "Spring", startDate: "2026-02-30", weekCount: 16 }).success).toBe(false);
    expect(planSettingsSchema.safeParse({ name: 5, startDate: "2026-12-07", weekCount: 16 }).success).toBe(false);
  });
});
