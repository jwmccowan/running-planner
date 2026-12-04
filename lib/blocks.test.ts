import { describe, expect, it } from "vitest";
import { blockInfos } from "./blocks";
import { computeWeekSummaries } from "./calculations";
import type { Activity } from "./types";

const run = (date: string, distance: number): Activity => ({
  id: date,
  name: "Easy run",
  date,
  distance,
  intenseDistance: 0,
  type: "run",
  runType: "easy",
});

describe("blockInfos", () => {
  const weeks = computeWeekSummaries([run("2026-12-08", 10), run("2026-12-15", 12), run("2026-12-22", 20)], "2026-12-07", 4);

  it("numbers blocks from the plan's start and totals their weeks and distance", () => {
    expect(blockInfos(weeks, ["2026-12-21"])).toEqual([
      { startDate: "2026-12-07", number: 1, weekCount: 2, distance: 22 },
      { startDate: "2026-12-21", number: 2, weekCount: 2, distance: 20 },
    ]);
  });

  it("is one block without bars, and ignores bars outside the plan", () => {
    expect(blockInfos(weeks, ["2027-03-01"])).toEqual([{ startDate: "2026-12-07", number: 1, weekCount: 4, distance: 42 }]);
  });
});
