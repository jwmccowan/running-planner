import { describe, expect, it } from "vitest";
import { computeWeekSummaries } from "./calculations";
import { heightPercent, loadChart, niceScale, weekLabelStep } from "./load-chart";
import type { Activity } from "./types";

function run(date: string, distance: number, status?: Activity["status"]): Activity {
  return { id: `${date}-${distance}`, name: "Run", date, distance, intenseDistance: 0, type: "run", runType: "easy", status };
}

describe("niceScale", () => {
  it("rounds the top up to a whole step, with at most 5 steps", () => {
    expect(niceScale(38)).toEqual({ max: 40, ticks: [0, 10, 20, 30, 40] });
    expect(niceScale(41)).toEqual({ max: 50, ticks: [0, 10, 20, 30, 40, 50] });
    expect(niceScale(51)).toEqual({ max: 60, ticks: [0, 20, 40, 60] });
    expect(niceScale(120)).toEqual({ max: 150, ticks: [0, 50, 100, 150] });
  });

  it("keeps an exact step as the top", () => {
    expect(niceScale(50).max).toBe(50);
  });

  it("has a minimum height, so an empty plan still has an axis", () => {
    expect(niceScale(0)).toEqual({ max: 10, ticks: [0, 2, 4, 6, 8, 10] });
    expect(niceScale(3).max).toBe(10);
  });
});

describe("loadChart", () => {
  const summaries = computeWeekSummaries(
    [run("2026-12-08", 10), run("2026-12-13", 16), run("2026-12-15", 30), run("2026-12-22", 5, "missed")],
    "2026-12-07",
    3,
    [20]
  );

  it("has a column per week, numbered from 1", () => {
    const chart = loadChart(summaries, []);
    expect(chart.weeks.map((w) => [w.number, w.summary.startDate])).toEqual([
      [1, "2026-12-07"],
      [2, "2026-12-14"],
      [3, "2026-12-21"],
    ]);
  });

  it("scales to the highest of acute distance, longest run and the top of the ideal range", () => {
    // week 3's ideal range tops out highest, at 1.3 × (20 + 26 + 30) / 3 ≈ 32.9
    expect(loadChart(summaries, []).max).toBe(40);
    const highRange = computeWeekSummaries([], "2026-12-07", 1, [60]);
    expect(loadChart(highRange, []).max).toBe(80); // 1.3 × 60 = 78
  });

  it("follows the summaries, so missed runs are left out", () => {
    expect(loadChart(summaries, []).weeks[2].summary.acuteDistance).toBe(0);
  });

  it("marks the weeks that start a block, never the first", () => {
    const chart = loadChart(summaries, ["2026-12-07", "2026-12-21"]);
    expect(chart.weeks.map((w) => w.blockStart)).toEqual([false, false, true]);
  });
});

describe("heightPercent", () => {
  it("is the share of the chart's height, clamped to it", () => {
    expect(heightPercent(10, 40)).toBe(25);
    expect(heightPercent(-5, 40)).toBe(0);
    expect(heightPercent(50, 40)).toBe(100);
  });
});

describe("weekLabelStep", () => {
  it("labels every week on shorter plans and thins the labels on long ones", () => {
    expect(weekLabelStep(16)).toBe(1);
    expect(weekLabelStep(20)).toBe(1);
    expect(weekLabelStep(24)).toBe(2);
    expect(weekLabelStep(52)).toBe(3);
  });
});
