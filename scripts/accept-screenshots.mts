// Replaces screenshot baselines with what CI rendered in the latest failed run on this branch.
// Usage: pnpm screenshots:accept   (push first, and let CI fail on the screenshots)
import { execFileSync } from "child_process";
import { copyFileSync, mkdtempSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { basename, join } from "path";

const BASELINES = "e2e/screenshots.e2e.ts-snapshots";
const SUFFIX = "-chromium-linux.png";

const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8" }).trim();

const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
const head = run("git", ["rev-parse", "HEAD"]);
const [latest] = JSON.parse(
  run("gh", ["run", "list", "--workflow", "ci.yml", "--branch", branch, "--limit", "1", "--json", "databaseId,headSha,conclusion"])
) as { databaseId: number; headSha: string; conclusion: string }[];

if (!latest) {
  console.error(`No CI runs on ${branch}. Push your branch and let CI run first.`);
  process.exit(1);
}
if (latest.headSha !== head) {
  console.error(`The latest CI run on ${branch} is for ${latest.headSha.slice(0, 7)}, not your HEAD ${head.slice(0, 7)}. Push and wait for CI.`);
  process.exit(1);
}
if (latest.conclusion !== "failure") {
  console.error(`The latest CI run on ${branch} didn't fail (${latest.conclusion || "still running"}), so there are no new screenshots.`);
  process.exit(1);
}

const downloaded = mkdtempSync(join(tmpdir(), "screenshots-"));
try {
  run("gh", ["run", "download", String(latest.databaseId), "--name", "screenshots", "--dir", downloaded]);
} catch {
  console.error("That run failed, but not on screenshots: it has no new screenshots to accept.");
  process.exit(1);
}

const actuals = readdirSync(downloaded, { recursive: true, encoding: "utf8" }).filter((path) =>
  path.endsWith("-actual.png")
);
for (const path of actuals) {
  const baseline = join(BASELINES, basename(path).replace(/-actual\.png$/, SUFFIX));
  copyFileSync(join(downloaded, path), baseline);
  console.log(`Updated ${baseline}`);
}
console.log("\nReview the new images (git diff, or the PR's file view), then commit and push.");
