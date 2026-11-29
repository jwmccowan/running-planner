// Works with the screenshot tests' results from the latest failed CI run on this branch.
// Usage: pnpm screenshots:review               open the Playwright report (expected, actual and diff images)
//        pnpm screenshots:accept [name ...]    copy CI's images over the baselines (no names = all of them)
// Push first, and let CI fail on the screenshots.
import { execFileSync } from "child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync } from "fs";
import { createServer, type AddressInfo } from "net";
import { tmpdir } from "os";
import { basename, join } from "path";

const BASELINES = "e2e/screenshots.e2e.ts-snapshots";
const SUFFIX = "-chromium-linux.png";

const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8" }).trim();

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function latestFailedRunId(): number {
  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  const head = run("git", ["rev-parse", "HEAD"]);
  const [latest] = JSON.parse(
    run("gh", ["run", "list", "--workflow", "ci.yml", "--branch", branch, "--limit", "1", "--json", "databaseId,headSha,conclusion"])
  ) as { databaseId: number; headSha: string; conclusion: string }[];

  if (!latest) fail(`No CI runs on ${branch}. Push your branch and let CI run first.`);
  if (latest.headSha !== head) {
    fail(`The latest CI run on ${branch} is for ${latest.headSha.slice(0, 7)}, not your HEAD ${head.slice(0, 7)}. Push and wait for CI.`);
  }
  if (latest.conclusion !== "failure") {
    fail(`The latest CI run on ${branch} didn't fail (${latest.conclusion || "still running"}), so there's nothing to review.`);
  }
  return latest.databaseId;
}

// null when the run has no such artifact; a failed download stops the script
function download(runId: number, artifact: string): string | null {
  const dir = mkdtempSync(join(tmpdir(), `${artifact}-`));
  try {
    execFileSync("gh", ["run", "download", String(runId), "--name", artifact, "--dir", dir], { stdio: "pipe" });
  } catch (error) {
    const stderr = String((error as { stderr?: Buffer }).stderr ?? "");
    if (stderr.includes("no artifact matches")) return null;
    fail(`Couldn't download ${artifact} from CI. Try again.\n${stderr.trim()}`);
  }
  return dir;
}

// What CI rendered for each failing screenshot, by screenshot name
function downloadScreenshots(runId: number): Map<string, string> | null {
  const dir = download(runId, "screenshots");
  if (!dir) return null;
  return new Map(
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((path) => path.endsWith("-actual.png"))
      .map((path) => [basename(path).replace(/-actual\.png$/, ""), join(dir, path)])
  );
}

const baselinePath = (name: string) => join(BASELINES, name + SUFFIX);

// Playwright's report server always defaults to port 9323, which may already be serving another report
function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

async function review() {
  const runId = latestFailedRunId();
  const report = download(runId, "playwright-report") ?? fail("That run has no Playwright report.");
  const names = [...(downloadScreenshots(runId)?.keys() ?? [])];
  const changed = names.filter((name) => existsSync(baselinePath(name)));
  const added = names.filter((name) => !existsSync(baselinePath(name)));
  if (changed.length > 0) console.log(`Changed: ${changed.join(", ")}`);
  if (added.length > 0) {
    console.log(`New, no baseline yet: ${added.join(", ")}`);
    console.log("  (the report shows these as a mismatch with the same image as expected and actual)");
  }
  if (names.length === 0) console.log("No screenshots changed: the run failed on other tests.");
  console.log("\nOpening the report. Press Ctrl+C when you're done.");
  const port = String(await freePort());
  execFileSync("pnpm", ["exec", "playwright", "show-report", report, "--port", port], { stdio: "inherit" });
}

function accept(names: string[]) {
  const actuals =
    downloadScreenshots(latestFailedRunId()) ?? fail("That run failed, but not on screenshots: there's nothing to accept.");

  const unknown = names.filter((name) => !actuals.has(name));
  if (unknown.length > 0) {
    fail(`No new screenshot for ${unknown.join(", ")}. Changed in CI: ${[...actuals.keys()].join(", ")}`);
  }

  const chosen = [...actuals].filter(([name]) => names.length === 0 || names.includes(name));
  for (const [name, actual] of chosen) {
    const baseline = baselinePath(name);
    copyFileSync(actual, baseline);
    console.log(`Updated ${baseline}`);
  }
  const skipped = [...actuals.keys()].filter((name) => !names.includes(name) && names.length > 0);
  if (skipped.length > 0) console.log(`\nAlso changed in CI, not accepted this time: ${skipped.join(", ")}`);
  console.log("\nCommit and push the updated images.");
}

const [command, ...args] = process.argv.slice(2);
if (command === "review") await review();
else if (command === "accept") accept(args);
else fail("Usage: tsx scripts/screenshots.mts review | accept [name ...]");
