import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, isIsoDate, isMonday, mondayOf, nextMonday, todayIso, weekDates, weeksBetween } from "./dates";

describe("addDays", () => {
  it("adds and subtracts days across months, years and leap days", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("isIsoDate", () => {
  it("accepts real dates written YYYY-MM-DD, leap days included", () => {
    expect(isIsoDate("2026-12-07")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
  });

  it("rejects dates that don't exist, other formats and non-strings", () => {
    expect(isIsoDate("2026-11-31")).toBe(false);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("2026-00-10")).toBe(false);
    expect(isIsoDate("2026-12-7")).toBe(false);
    expect(isIsoDate("next week")).toBe(false);
    expect(isIsoDate(20261207)).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});

describe("weeksBetween", () => {
  it("counts whole weeks between Mondays", () => {
    expect(weeksBetween("2026-12-07", "2026-11-23")).toBe(-2);
    expect(weeksBetween("2026-12-07", "2026-12-21")).toBe(2);
    expect(weeksBetween("2026-12-07", "2026-12-07")).toBe(0);
  });
});

describe("Mondays", () => {
  it("checks for Mondays", () => {
    expect(isMonday("2026-12-07")).toBe(true);
    expect(isMonday("2026-12-08")).toBe(false);
    expect(isMonday("2026-12-13")).toBe(false);
  });

  it("finds the Monday of a date's week, treating Sunday as the end of the week", () => {
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-10")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  it("finds the next Monday, a week ahead when it's already Monday", () => {
    expect(nextMonday("2026-12-13")).toBe("2026-12-14");
    expect(nextMonday("2026-12-09")).toBe("2026-12-14");
    expect(nextMonday("2026-12-07")).toBe("2026-12-14");
  });
});

describe("weekDates", () => {
  it("lists Monday to Sunday", () => {
    expect(weekDates("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("todayIso", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives today's date where the code runs, as YYYY-MM-DD", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 23, 30));
    expect(todayIso()).toBe("2026-12-08");
  });
});
