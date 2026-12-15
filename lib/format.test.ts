import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatDistance,
  formatLongDate,
  formatNumber,
  formatTimeAgo,
  formatPlanRange,
  formatDay,
  formatShortDate,
  formatWeekRange,
  listWeeks,
  plural,
} from "./format";

describe("numbers and distances", () => {
  it("rounds to one decimal place, dropping a trailing .0", () => {
    expect(formatNumber(12)).toBe("12");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(12.25)).toBe("12.3");
    expect(formatNumber(9.96)).toBe("10");
    expect(formatNumber(-0.04)).toBe("0");
  });

  it("shows distances in km", () => {
    expect(formatDistance(8)).toBe("8 km");
    expect(formatDistance(21.1)).toBe("21.1 km");
  });
});

describe("dates", () => {
  it("formats a long date with the weekday", () => {
    expect(formatLongDate("2026-12-08")).toBe("Tuesday, December 8, 2026");
  });

  it("formats a short date, optionally with the weekday", () => {
    expect(formatShortDate("2026-12-08")).toBe("Dec 8, 2026");
    expect(formatShortDate("2026-12-08", { withWeekday: true })).toBe("Tue, Dec 8, 2026");
    expect(formatDay("2026-12-08")).toBe("Tue, Dec 8");
  });

  it("formats a week's range without years", () => {
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("Dec 28 – Jan 3");
  });

  it("formats a plan's range, with the start year only when it differs", () => {
    expect(formatPlanRange("2027-03-01", "2027-06-20")).toBe("Mar 1 – Jun 20, 2027");
    expect(formatPlanRange("2026-12-07", "2027-03-28")).toBe("Dec 7, 2026 – Mar 28, 2027");
  });
});

describe("times", () => {
  const at = new Date("2026-12-02T03:14:00Z");

  it("shows a date and time in the viewer's time zone", () => {
    // Some ICU versions put a narrow no-break space before AM/PM
    const dateTime = (timeZone: string) => formatDateTime(at, timeZone).replace(/\s/g, " ");
    expect(dateTime("UTC")).toBe("Dec 2, 2026, 3:14 AM");
    expect(dateTime("Australia/Sydney")).toBe("Dec 2, 2026, 2:14 PM");
  });

  it("says how long ago, in the largest whole unit", () => {
    const ago = (ms: number) => formatTimeAgo(new Date(at.getTime() - ms), at);
    expect(ago(30 * 1000)).toBe("just now");
    expect(ago(5 * 60 * 1000)).toBe("5 minutes ago");
    expect(ago(90 * 60 * 1000)).toBe("1 hour ago");
    expect(ago(30 * 60 * 60 * 1000)).toBe("yesterday");
    expect(ago(21 * 24 * 60 * 60 * 1000)).toBe("21 days ago");
  });
});

describe("words", () => {
  it("lists weeks and counts things in words", () => {
    expect(listWeeks([3])).toBe("week 3");
    expect(listWeeks([3, 4, 5])).toBe("weeks 3, 4 and 5");
    expect(plural(1, "week")).toBe("1 week");
    expect(plural(3, "week")).toBe("3 weeks");
  });
});
