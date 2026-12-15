import { describe, expect, it } from "vitest";
import {
  activityNameSchema,
  activityNotesSchema,
  kmSchema,
  plannedDistancesSchema,
  ranDistancesSchema,
} from "./activity-schema";
import { firstProblem } from "./first-problem";

describe("activity schemas", () => {
  it("takes a name of 1–100 characters once trimmed", () => {
    expect(activityNameSchema.parse("  Parkrun ")).toBe("Parkrun");
    expect(firstProblem(activityNameSchema, "   ")).toBe("Name can't be empty");
    expect(firstProblem(activityNameSchema, "x".repeat(101))).toBe("Name must be at most 100 characters");
  });

  it("takes notes of up to 1000 characters, and blank notes", () => {
    expect(activityNotesSchema.parse("")).toBe("");
    expect(firstProblem(activityNotesSchema, "x".repeat(1000))).toBeNull();
    expect(firstProblem(activityNotesSchema, "x".repeat(1001))).toBe("Notes must be at most 1000 characters");
  });

  it("takes a distance from 0 to 300 km, and says so for anything else", () => {
    const distance = kmSchema("Distance run");
    expect(firstProblem(distance, 0)).toBeNull();
    expect(firstProblem(distance, 300)).toBeNull();
    for (const wrong of [-1, 301, Number.NaN, Number.POSITIVE_INFINITY, "5"]) {
      expect(firstProblem(distance, wrong)).toBe("Distance run must be 0–300 km");
    }
  });

  it("keeps intense distance within the distance, planned and run", () => {
    expect(firstProblem(plannedDistancesSchema, { distance: 8, intenseDistance: 8 })).toBeNull();
    expect(firstProblem(plannedDistancesSchema, { distance: 5, intenseDistance: 6 })).toBe(
      "Intense distance can't be more than the distance"
    );
    expect(firstProblem(ranDistancesSchema, { distance: 5, intenseDistance: 6 })).toBe(
      "Intense distance run can't be more than the distance run"
    );
  });

  it("names the distance first when both are out of range", () => {
    expect(firstProblem(plannedDistancesSchema, { distance: 400, intenseDistance: 500 })).toBe(
      "Distance must be 0–300 km"
    );
  });
});
