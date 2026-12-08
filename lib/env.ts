// Fails fast with a clear message when required configuration is missing or malformed (see .env.example)
const REQUIRED = ["DATABASE_URL", "BETTER_AUTH_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] as const;

export function assertServerEnv(): void {
  const missing: string[] = REQUIRED.filter((name) => !process.env[name]);
  if (process.env.VERCEL_ENV !== "preview" && !process.env.BETTER_AUTH_URL) missing.push("BETTER_AUTH_URL");
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}. See .env.example.`);
  }
  maxPlansPerUser();
}

const DEFAULT_MAX_PLANS_PER_USER = 2;

// How many plans a user can own. A value that isn't a whole number (e.g. "abc", which would be NaN and turn
// the cap off) is an error rather than no cap
export function maxPlansPerUser(): number {
  const raw = process.env.MAX_PLANS_PER_USER;
  if (raw === undefined || raw.trim() === "") return DEFAULT_MAX_PLANS_PER_USER;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`MAX_PLANS_PER_USER must be a whole number of plans (got "${raw}"). See .env.example.`);
  }
  return value;
}
