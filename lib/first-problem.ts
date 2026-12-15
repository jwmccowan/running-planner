import type { z } from "zod";

// The first thing wrong with a value, worded for the person who typed it, or null when it's fine
export const firstProblem = (schema: z.ZodType, value: unknown): string | null => {
  const result = schema.safeParse(value);
  return result.success ? null : result.error.issues[0].message;
};
