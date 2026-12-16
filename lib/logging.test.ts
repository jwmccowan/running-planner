import { describe, expect, it } from "vitest";
import { notLoggedBefore, todayLog } from "./logging";
import type { Activity, ActivityStatus } from "./types";

const run = (id: string, date: string, status?: ActivityStatus): Activity => ({
  id,
  name: "Easy run",
  date,
  type: "run",
  runType: "easy",
  distance: 6,
  intenseDistance: 0,
  ...(status && { status }),
});

const gym = (id: string, date: string): Activity => ({ id, name: "Gym", date, type: "gym" });

const TODAY = "2026-12-10";
const none = new Set<string>();
const ids = (activities: Activity[]) => activities.map((a) => a.id);
const days = (log: ReturnType<typeof todayLog>) => log.notLogged.map((d) => [d.date, ids(d.activities)]);

describe("today", () => {
  it("lists today's activities in the plan's order", () => {
    const log = todayLog([run("b", TODAY), gym("a", TODAY), run("x", "2026-12-11")], TODAY, none);
    expect(ids(log.today)).toEqual(["b", "a"]);
  });

  it("finds the next run still to log after today, not gym", () => {
    const activities = [gym("g", "2026-12-11"), run("done", "2026-12-12", "completed"), run("n", "2026-12-13")];
    expect(todayLog(activities, TODAY, none).next?.id).toBe("n");
    expect(todayLog([run("t", TODAY)], TODAY, none).next).toBeUndefined();
  });
});

describe("not logged yet", () => {
  it("shows up to 3 days, oldest first, and counts the rest", () => {
    const activities = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"].map((date, i) =>
      run(`r${i}`, date)
    );
    const log = todayLog(activities, TODAY, none);
    expect(days(log)).toEqual([
      ["2026-12-05", ["r0"]],
      ["2026-12-06", ["r1"]],
      ["2026-12-07", ["r2"]],
    ]);
    expect(log.moreDays).toBe(2);
    expect(log.allLogged).toBe(false);
  });

  it("leaves out what was logged before you came, and keeps what you logged here", () => {
    const before = [run("a", "2026-12-08"), run("b", "2026-12-08", "completed"), run("c", "2026-12-09")];
    expect(days(todayLog(before, TODAY, none))).toEqual([
      ["2026-12-08", ["a"]],
      ["2026-12-09", ["c"]],
    ]);

    const seen = new Set(ids(notLoggedBefore(before, TODAY)));
    const after = [run("a", "2026-12-08", "completed"), before[1], before[2]];
    expect(days(todayLog(after, TODAY, seen))).toEqual([
      ["2026-12-08", ["a"]],
      ["2026-12-09", ["c"]],
    ]);
  });

  it("brings in the next day once a shown day is logged", () => {
    const activities = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"].map((date, i) => run(`r${i}`, date));
    const seen = new Set(["r0", "r1", "r2"]);
    const logged = [run("r0", "2026-12-05", "missed"), ...activities.slice(1)];
    const log = todayLog(logged, TODAY, seen);
    expect(log.notLogged.map((d) => d.date)).toEqual(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"]);
    expect(log.moreDays).toBe(0);
  });

  it("says when everything before today is logged", () => {
    const log = todayLog([run("a", "2026-12-08", "completed"), run("t", TODAY)], TODAY, none);
    expect(log.notLogged).toEqual([]);
    expect(log.allLogged).toBe(true);
  });
});

describe("the volt Log…", () => {
  it("is today's first activity to log", () => {
    const activities = [run("old", "2026-12-08"), run("t1", TODAY, "completed"), run("t2", TODAY)];
    expect(todayLog(activities, TODAY, none).primaryId).toBe("t2");
  });

  it("is the oldest before today when today is logged or empty", () => {
    const activities = [run("old", "2026-12-08"), run("newer", "2026-12-09"), run("t", TODAY, "completed")];
    expect(todayLog(activities, TODAY, none).primaryId).toBe("old");
    expect(todayLog([run("t", TODAY, "completed")], TODAY, none).primaryId).toBeUndefined();
  });
});
