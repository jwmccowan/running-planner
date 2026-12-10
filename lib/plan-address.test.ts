import { describe, expect, it } from "vitest";
import { dayAddress, readPlanAddress, weekAddress, weekIndexOf } from "./plan-address";

// A 4-week plan from Monday 2026-12-07 to Sunday 2027-01-03
const read = (query: string) => readPlanAddress(new URLSearchParams(query), "2026-12-07", 4);

describe("readPlanAddress", () => {
  it("reads a week, counted from 1, as its index", () => {
    expect(read("week=1")).toEqual({ week: 0, day: null });
    expect(read("week=4")).toEqual({ week: 3, day: null });
  });

  it("ignores a week outside the plan or that isn't a whole number", () => {
    for (const week of ["0", "5", "-1", "1.5", "two", ""]) {
      expect(read(`week=${week}`)).toEqual({ week: null, day: null });
    }
    expect(read("")).toEqual({ week: null, day: null });
  });

  it("reads a day with the week it's in", () => {
    expect(read("day=2026-12-07")).toEqual({ week: 0, day: "2026-12-07" });
    expect(read("day=2026-12-20")).toEqual({ week: 1, day: "2026-12-20" });
    expect(read("day=2027-01-03")).toEqual({ week: 3, day: "2027-01-03" });
  });

  it("lets a day win over a week, since it names its own", () => {
    expect(read("week=1&day=2026-12-29")).toEqual({ week: 3, day: "2026-12-29" });
  });

  it("ignores a day outside the plan or that isn't a real date, falling back to the week", () => {
    expect(read("day=2026-12-06")).toEqual({ week: null, day: null });
    expect(read("day=2027-01-04")).toEqual({ week: null, day: null });
    expect(read("day=2026-11-31&week=2")).toEqual({ week: 1, day: null });
    expect(read("day=tomorrow&week=2")).toEqual({ week: 1, day: null });
  });
});

describe("weekIndexOf", () => {
  it("gives a date's week in the plan, or null outside it", () => {
    expect(weekIndexOf("2026-12-13", "2026-12-07", 4)).toBe(0);
    expect(weekIndexOf("2026-12-14", "2026-12-07", 4)).toBe(1);
    expect(weekIndexOf("2026-12-06", "2026-12-07", 4)).toBeNull();
    expect(weekIndexOf("2027-01-04", "2026-12-07", 4)).toBeNull();
  });
});

describe("addresses", () => {
  it("writes a week counted from 1, and a day", () => {
    expect(weekAddress("/plans/p", 0)).toBe("/plans/p?week=1");
    expect(dayAddress("/plans/p", "2026-12-08")).toBe("/plans/p?day=2026-12-08");
  });
});
