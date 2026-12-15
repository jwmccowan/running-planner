import { describe, expect, it } from "vitest";
import { firstProblem } from "./first-problem";
import { planNameSchema, planSettingsDraftProblems } from "./plan-settings-schema";

describe("plan settings schemas", () => {
  it("finds nothing wrong with good settings", () => {
    expect(planSettingsDraftProblems({ name: "Spring build", startDate: "2026-12-07", weekCount: 16 })).toEqual({
      name: null,
      startDate: null,
      weekCount: null,
    });
  });

  it("says what's wrong with each field", () => {
    expect(planSettingsDraftProblems({ name: "  ", startDate: "2026-12-08", weekCount: 0 })).toEqual({
      name: "Name can't be empty",
      startDate: "Start date must be a Monday",
      weekCount: "Weeks must be a whole number from 1 to 52",
    });
    for (const weekCount of [53, 1.5, Number.NaN]) {
      expect(planSettingsDraftProblems({ name: "Spring", startDate: "2026-12-07", weekCount }).weekCount).toBe(
        "Weeks must be a whole number from 1 to 52"
      );
    }
    expect(planSettingsDraftProblems({ name: "Spring", startDate: "2026-02-30", weekCount: 4 }).startDate).toBe(
      "Start date must be a Monday"
    );
  });

  it("checks a name's length as typed, then trims it", () => {
    expect(planNameSchema.parse("  Spring build ")).toBe("Spring build");
    expect(firstProblem(planNameSchema, `${"x".repeat(100)} `)).toBe("Name must be at most 100 characters");
  });
});
