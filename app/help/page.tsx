import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/app/components/SiteHeader";
import { mcpResource } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "How it works · Buildweeks" };

const low = config.acuteRangeLow;
const high = config.acuteRangeHigh;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4">
      <h2 className="text-base font-semibold text-ink mb-1">{title}</h2>
      <div className="text-sm text-ink-soft leading-relaxed flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="border border-line rounded">
      <summary className="cursor-pointer select-none px-3 py-2 font-medium text-ink">{title}</summary>
      <div className="px-3 pb-3 flex flex-col gap-2">{children}</div>
    </details>
  );
}

export default async function HelpPage() {
  const user = await getCurrentUser();
  return (
    <>
      <SiteHeader user={user ?? undefined} />
      <div className="p-4 md:p-6 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight mb-2">How it works</h1>
        <p className="text-sm text-ink-soft leading-relaxed mb-4">
          Buildweeks lays out your training week by week and shows how each week&apos;s load compares
          with your recent running, so you can build up gradually.
        </p>

        <div className="text-sm border border-line bg-surface rounded p-3 mb-6 text-ink-soft">
          The thresholds below are the app&apos;s defaults, based on common rules of thumb. They aren&apos;t
          medical or coaching advice. If you&apos;re injured or unsure, talk to a professional.
        </div>

        <div className="flex flex-col gap-6">
          <Section id="acute" title="Acute distance">
            <p>
              This week&apos;s running distance: what you ran for runs marked done, the plan for the rest. Gym
              sessions and runs marked missed don&apos;t count.
            </p>
          </Section>

          <Section id="chronic" title="Chronic distance">
            <p>
              {`Your average weekly distance over the previous ${config.chronicWeeks} weeks: roughly what you're used to. Prior weeks count too.`}
            </p>
            <p>
              {`With fewer than ${config.chronicWeeks} weeks of history it averages what's there and says how many weeks, e.g. “(2 wks)”. With none, it shows “—”.`}
            </p>
          </Section>

          <Section id="range" title="Ideal acute range">
            <p>
              {`By default, ${low}–${high}× your chronic distance. Staying inside it means changing your load gradually rather than in big jumps. `}
            </p>
            <p>
              {`Acute distance turns amber above ${config.acuteRangeWarning}× your chronic distance, above the range, and red above ${config.acuteRangeAlert}×, with a ▲ and how far over it is, e.g. “above the range by 2 km”. A week below the range is shown in plain text with the words “below range”: it's usually a planned down week or a taper, not a problem.`}
            </p>
            <p>
              The range comes from the acute:chronic workload ratio, a popular but debated guideline. Treat it
              as a prompt to think, not a rule.
            </p>
            <p>
              {`Here the ratio compares a week with the ${config.chronicWeeks} weeks before it, not including it, so it reads a little higher than in studies that include the current week.`}
            </p>
          </Section>

          <Section id="easy" title="Percent easy">
            <p>
              {`The share of this week's distance run at an easy effort: distance minus intense distance. Many runners aim for most of their running to be easy; this app uses ${config.easyTargetPercent}% by default (the “80/20” idea), and says so when a week is below that. Below ${config.easyWarningPercent}% it turns amber.`}
            </p>
          </Section>

          <Section id="long-run" title="Longest run">
            <p>
              {`Each run is compared with your longest run in the ${config.longRunLookbackWeeks} weeks before it. A run more than ${config.longRunWarningPercent}% longer gets an amber ▲, and more than ${config.longRunAlertPercent}% a red one. An increase of ${config.longRunMinFlaggedKm} km or less isn't flagged, so short runs can grow a little at a time. Hover or tap the ▲ to see the numbers.`}
            </p>
            <p>
              {`A week's longest run shows the same comparison as a percentage, in plain text within ${config.longRunWarningPercent}%, amber or red above. Missed runs don't count, and a run with no earlier runs to compare against isn't checked.`}
            </p>
          </Section>

          <Section id="chart" title="Weekly load chart">
            <p>
              The chart at the top of a plan shows every week at once: acute distance as bars, the ideal acute
              range as a shaded band behind them, and your longest run as a line, with a ▲ where it jumps. Grey
              lines mark where blocks start.
            </p>
            <p>
              Each bar is solid for what you&apos;ve run and light for what&apos;s still to run, with an outline
              around the whole plan for the week. A missed run leaves a gap between the bar and the outline.
            </p>
            <p>
              Hover over a week, or tap it on a phone, to see its numbers. Click it (or tap{" "}
              <strong>Show week</strong>) to jump to that week in the plan.
            </p>
          </Section>

          <Section id="prior-weeks" title="Prior weeks">
            <p>
              {`Your actual weekly distances for up to ${config.chronicWeeks} weeks before the plan starts, and your longest run in the ${config.longRunLookbackWeeks} weeks before it, so the first weeks have something to compare against. Add them from `}
              <strong>Prior weeks</strong> on the plan page.
            </p>
          </Section>

          <Section id="generate" title="Generating a week">
            <p>
              Open a week and choose <strong>Generate week…</strong> to fill it with runs. Pick how many runs
              and a weekly distance;{" "}
              {`the distance starts at the bigger of your last two weeks plus ${config.generatedIncreasePercent}%, so a single down week doesn't hold you back, but never above ${config.acuteRangeHigh}× your chronic distance.`}
            </p>
            <p>
              The distance is split into a long run on Sunday, a midweek workout about the size of an easy run, and easy runs for the rest. The workout has a 1–2 km warm-up and cool-down around its intense part. Runs of 8 km or more are whole kilometres. The split doesn&apos;t look at your history, so keep an eye on the week&apos;s stats and the long-run ▲ after generating.
            </p>
            <p>
              It replaces anything already in the week, and you can undo it. It&apos;s a starting point: move
              runs to the days that suit you and adjust the distances.
            </p>
          </Section>

          <Section id="status" title="Planned, done and missed">
            <p>
              Tap an activity&apos;s status to cycle it: ○ planned, ✓ done, ✗ missed. On a computer, a planned activity&apos;s ○ appears when you point at it. A run marked done is
              recorded as run to plan; if it went differently, tap the day and change what you ran. The plan
              stays as it was, and the run shows the plan after what you ran, e.g. 7 / 8 km.
            </p>
            <p>
              Each activity has notes, in the day editor: what the session is, e.g. “6 × 800 m at 5k pace”, or
              how it went. They show under the activity when its week is open, and Claude can read them.
            </p>
            <p>
              The stats count what you ran for done runs and leave missed runs out, so past weeks show the load
              you actually did and later weeks build on it. Once a week has runs marked done or missed, its
              summary shows what you ran against the plan, e.g. “35 km ran of 36 planned”.
            </p>
            <p>
              While a plan is under way, today has a dark top edge and a “Today” label, and the current week is labelled{" "}
              <strong>This week</strong>. The plan opens at that week, so today&apos;s runs are the first thing
              you see. Today follows your device&apos;s date.
            </p>
          </Section>

          <Section id="blocks" title="Blocks">
            <p>
              Labelled lines split a plan into training blocks, each with its number, length and distance. Use <strong>Edit blocks</strong>{" "}
              to add, move or
              remove them. They&apos;re just for organising and don&apos;t change any numbers.
            </p>
          </Section>

          <Section id="claude" title="Using Buildweeks with Claude">
            <p>
              Connect Buildweeks to Claude to ask about and change your plans in a chat, for example “How’s my
              load this week?” or “Move Sunday’s long run to Saturday”. Claude’s changes are saved straight away,
              and a plan you have open picks them up when you switch back to it. Claude asks you to sign in to Buildweeks and allow access first,
              and it only ever sees your own plans.
            </p>
            <Disclosure title="Connect from claude.ai or Claude Desktop">
              <ol className="list-decimal pl-5 flex flex-col gap-1">
                <li>
                  In Claude, open <strong>Settings → Connectors</strong> and add a custom connector.
                </li>
                <li>
                  Name it Buildweeks and enter <code className="break-all">{mcpResource}</code> as the URL.
                </li>
                <li>
                  Choose <strong>Connect</strong>, sign in to Buildweeks and select <strong>Allow</strong>.
                </li>
              </ol>
            </Disclosure>
            <Disclosure title="Connect from Claude Code">
              <ol className="list-decimal pl-5 flex flex-col gap-1">
                <li>
                  In a terminal, run{" "}
                  <code className="break-all">claude mcp add --transport http buildweeks {mcpResource}</code>
                </li>
                <li>
                  In Claude Code, type <code>/mcp</code>, choose <strong>buildweeks</strong> and then{" "}
                  <strong>Authenticate</strong>.
                </li>
                <li>
                  Sign in to Buildweeks in the browser window that opens and select <strong>Allow</strong>.
                </li>
              </ol>
            </Disclosure>
            <Disclosure title="Disconnecting">
              <p>
                Go to{" "}
                <Link href="/account" className="link">
                  Account
                </Link>{" "}
                → <strong>Connected apps</strong> and select <strong>Disconnect</strong>. The app loses access
                straight away. Removing the connector in Claude doesn&apos;t revoke its access on its own.
              </p>
            </Disclosure>
          </Section>

          <Section id="colours" title="Colours">
            <p>
              Colour is kept for things that need your attention: amber for a warning and red for an alert, always
              with a ▲ or words as well. Yellow-green labels mark today and this week. Everything else is plain, so a healthy plan
              looks calm.
            </p>
            <ul className="flex flex-wrap gap-2">
              <li className="px-2 py-0.5 rounded border border-line bg-paper text-ink">Easy run</li>
              <li className="px-2 py-0.5 rounded border border-transparent bg-surface text-ink">Easy run, done</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-line border-l-ink bg-paper text-ink font-semibold">Long run</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-intense-soft border-l-intense bg-paper text-intense-ink">Workout or race</li>
              <li className="px-2 py-0.5 rounded border border-dashed border-line-strong text-muted">Gym</li>
            </ul>
            <p>Planned runs are outlined and done runs filled in, so you can see how far through the plan you are. Long runs have a dark edge, and workouts and races are indigo because they&apos;re intense. Gym sessions don&apos;t count toward your running load, so they stay in the background.</p>
          </Section>
        </div>

        <p className="mt-8 text-sm">
          <Link href="/privacy" className="link">
            Privacy
          </Link>
        </p>
      </div>
    </>
  );
}
