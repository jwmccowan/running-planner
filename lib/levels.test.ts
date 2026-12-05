import { describe, expect, it } from "vitest";
import { computeWeekSummaries } from "./calculations";
import { acuteLevel, acuteLevelWords, belowEasyTarget, easyLevel } from "./levels";
import type { WeekSummary } from "./types";

const base = computeWeekSummaries([], "2026-12-07", 1)[0];
const week = (fields: Partial<WeekSummary>): WeekSummary => ({ ...base, ...fields });

describe("acuteLevel", () => {
  const level = (acuteDistance: number, chronicDistance: number | null = 100) =>
    acuteLevel(week({ acuteDistance, chronicDistance }));

  it("has no level without history", () => {
    expect(level(30, null)).toBeNull();
  });

  it("is neutral in range, a warning above 1.3× and an alert above 1.4×, but not at exactly those", () => {
    expect(level(80)).toBe("ok");
    expect(level(130)).toBe("ok");
    expect(level(130.1)).toBe("warning");
    expect(level(140)).toBe("warning");
    expect(level(140.1)).toBe("alert");
  });

  it("calls a week under 0.8× below range, not a risk", () => {
    expect(level(79.9)).toBe("below");
    expect(level(0)).toBe("below");
  });

  it("treats any running after weeks of none as an alert", () => {
    expect(level(10, 0)).toBe("alert");
    expect(level(0, 0)).toBe("ok");
  });
});

describe("acuteLevelWords", () => {
  const words = (acuteDistance: number, chronicDistance: number | null = 100) =>
    acuteLevelWords(
      week({ acuteDistance, chronicDistance, idealAcuteRange: chronicDistance === null ? null : [chronicDistance * 0.8, chronicDistance * 1.3] })
    );

  it("says how far above the range a week is", () => {
    expect(words(130.4)).toBe("above your range by 0.4 km");
    expect(words(150)).toBe("well above your range by 20 km");
  });

  it("names the other levels, and has nothing to say without history", () => {
    expect(words(100)).toBe("inside your range");
    expect(words(50)).toBe("below your range");
    expect(words(30, null)).toBeNull();
  });
});

describe("easyLevel and belowEasyTarget", () => {
  it("warns below 70% easy and notes anything below the 80% target", () => {
    expect(easyLevel(week({ acuteDistance: 10, percentEasy: 70 }))).toBe("ok");
    expect(easyLevel(week({ acuteDistance: 10, percentEasy: 69.9 }))).toBe("warning");
    expect(belowEasyTarget(week({ acuteDistance: 10, percentEasy: 80 }))).toBe(false);
    expect(belowEasyTarget(week({ acuteDistance: 10, percentEasy: 79 }))).toBe(true);
  });

  it("doesn't judge a week with no running", () => {
    expect(easyLevel(week({ acuteDistance: 0, percentEasy: 0 }))).toBe("ok");
    expect(belowEasyTarget(week({ acuteDistance: 0, percentEasy: 0 }))).toBe(false);
  });
});
