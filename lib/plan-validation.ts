import {
  activityNameSchema,
  activityNotesSchema,
  firstProblem,
  plannedDistancesSchema,
  ranDistancesSchema,
} from "./activity-schema";
import { limits } from "./limits";
import { addDays, isIsoDate, isMonday } from "./dates";
import { DISTANCE_UNIT } from "./format";
import { ACTIVITY_STATUSES, RUN_TYPES, type Activity, type Plan } from "./types";

function nameProblem(label: string, name: unknown): string | null {
  if (typeof name !== "string" || name.trim() === "") return `${label} can't be empty`;
  if (name.length > limits.maxNameLength) return `${label} must be at most ${limits.maxNameLength} characters`;
  return null;
}

function isDistance(value: unknown, max: number): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}

export function planSettingsProblems(fields: Pick<Plan, "name" | "startDate" | "weekCount">): string[] {
  const problems: string[] = [];
  const name = nameProblem("Plan name", fields.name);
  if (name) problems.push(name);
  if (!isIsoDate(fields.startDate) || !isMonday(fields.startDate)) {
    problems.push("Start date must be a Monday");
  }
  if (!Number.isInteger(fields.weekCount) || fields.weekCount < 1 || fields.weekCount > limits.maxWeeks) {
    problems.push(`Weeks must be a whole number from 1 to ${limits.maxWeeks}`);
  }
  return problems;
}

// "Distance must be 0–300 km" → "Activity on 2026-12-08: distance must be 0–300 km"
const about = (where: string, problem: string | null) =>
  problem && `${where}: ${problem[0].toLowerCase()}${problem.slice(1)}`;

function activityProblem(a: Activity, startDate: string, endExclusive: string): string | null {
  const where = `Activity on ${a.date}`;
  if (typeof a.id !== "string" || a.id === "" || a.id.length > limits.maxNameLength) return `${where} has an invalid id`;
  const name = about(where, firstProblem(activityNameSchema, a.name));
  if (name) return name;
  if (!isIsoDate(a.date) || a.date < startDate || a.date >= endExclusive) return `${where} is outside the plan`;
  if (a.type !== "run" && a.type !== "gym") return `${where} has an unknown type`;
  if (a.status !== undefined && !ACTIVITY_STATUSES.includes(a.status)) return `${where} has an unknown status`;
  if (a.notes !== undefined) {
    const notes = about(where, firstProblem(activityNotesSchema, a.notes));
    if (notes) return notes;
  }
  if (a.type === "gym") {
    if ("distance" in a || "intenseDistance" in a || "actual" in a) return `${where}: gym sessions have no distance`;
    return null;
  }
  if (!RUN_TYPES.includes(a.runType)) return `${where} has an unknown run type`;
  const planned = about(where, firstProblem(plannedDistancesSchema, a));
  if (planned) return planned;
  if (a.actual !== undefined) {
    if (a.status !== "completed") return `${where}: only done runs have a distance run`;
    return about(where, firstProblem(ranDistancesSchema, a.actual));
  }
  return null;
}

export function planProblems(plan: Plan): string[] {
  const problems = planSettingsProblems(plan);
  if (problems.length > 0) return problems;

  const endExclusive = addDays(plan.startDate, plan.weekCount * 7);

  if (plan.priorWeeklyDistances.length > limits.maxPriorWeeks) {
    problems.push(`At most ${limits.maxPriorWeeks} prior weeks`);
  }
  if (!plan.priorWeeklyDistances.every((d) => isDistance(d, limits.maxPriorWeekDistanceKm))) {
    problems.push(`Prior weekly distances must be 0–${limits.maxPriorWeekDistanceKm} ${DISTANCE_UNIT}`);
  }
  if (plan.priorLongestRun !== null && !isDistance(plan.priorLongestRun, limits.maxActivityDistanceKm)) {
    problems.push(`Prior longest run must be 0–${limits.maxActivityDistanceKm} ${DISTANCE_UNIT}`);
  }
  if (!plan.blockStarts.every((d) => isIsoDate(d) && isMonday(d) && d > plan.startDate && d < endExclusive)) {
    problems.push("Block bars must be on Mondays inside the plan, after its first week");
  }

  const perDay = new Map<string, number>();
  const ids = new Set<string>();
  for (const a of plan.activities) {
    const problem = activityProblem(a, plan.startDate, endExclusive);
    if (problem) problems.push(problem);
    if (ids.has(a.id)) problems.push(`Duplicate activity id ${a.id}`);
    ids.add(a.id);
    perDay.set(a.date, (perDay.get(a.date) ?? 0) + 1);
  }
  for (const [date, count] of perDay) {
    if (count > limits.maxActivitiesPerDay) {
      problems.push(`${date} has ${count} activities (max ${limits.maxActivitiesPerDay} per day)`);
    }
  }
  return problems;
}
