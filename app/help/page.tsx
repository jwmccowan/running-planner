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
              {`Above ${config.acuteRangeWarning}× your chronic distance a week is a big step, in amber, and above ${config.acuteRangeAlert}× a much bigger step, in red, always with a ▲, how far over it is (e.g. “above your range by 2 km”) and the distance that would keep it inside. A week below the range is shown in plain text with the words “below your range”: it's usually a planned down week or a taper.`}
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
              {`Each run is compared with your longest run in the ${config.longRunLookbackWeeks} weeks before it. A run more than ${config.longRunWarningPercent}% longer is a big step, with an amber ▲, and more than ${config.longRunAlertPercent}% a much bigger step, with a red one. An increase of ${config.longRunMinFlaggedKm} km or less isn't flagged, so short runs can grow a little at a time, and races aren't flagged: a race is the distance it is. Hover or tap the ▲ to see the numbers.`}
            </p>
            <p>
              {`A week's longest run shows the same comparison as a percentage, in plain text within ${config.longRunWarningPercent}%, amber or red above. Missed runs don't count, and a run with no earlier runs to compare against isn't checked.`}
            </p>
          </Section>

          <Section id="tabs" title="Today, Plan and Insights">
            <p>
              Each plan has three tabs. <strong>Today</strong> is for logging: today&apos;s runs, the days before
              today not logged yet, and this week at a glance. <strong>Plan</strong> is for
              shaping weeks: any big steps, the load chart, then the calendar. <strong>Insights</strong> has the
              other charts: what you&apos;ve run, blocks, big steps, how the plan builds, and its mix of runs.
            </p>
            <p>
              Tap a week anywhere (a row in the plan, a bar in a chart) to open it: on a computer it opens in a
              panel beside the plan, on a phone it slides up from the bottom. The week shows the same four
              figures everywhere: what you&apos;ve run, against the last four weeks, your long run and how much
              was easy, then every run with its status. Tap a run to edit its day.
            </p>
          </Section>

          <Section id="chart" title="Weekly load chart">
            <p>
              The chart on the Plan tab shows every week at once: its distance as a bar on the ideal range, the
              shaded band behind it. Weeks you&apos;ve run are solid, weeks to come pale, and this week is
              yellow-green. A big step is amber or red with a ▲. Where you ran less than planned, a light bar
              behind shows the plan.
            </p>
            <p>Hover over a week to see its distance, and click or tap it to open the week.</p>
          </Section>

          <Section id="big-steps" title="Big steps">
            <p>
              {`A big step is a week above your range, or a long run more than ${config.longRunWarningPercent}% longer than your last ${config.longRunLookbackWeeks} weeks. Each comes with the distance that would keep it inside the rule of thumb, e.g. “17.5 km keeps it within ${config.longRunWarningPercent}%”. The Plan tab lists them above the chart, and Insights explains each one.`}
            </p>
            <p>
              These are rules of thumb. Going past one is worth a second look, not a reason to stop.
            </p>
          </Section>

          <Section id="missed" title="Missed runs">
            <p>
              A missed run doesn&apos;t count toward your load, so it lowers the average that later weeks are
              compared with. When that makes a later week a bigger step than planned, the week where the run
              was missed says so once, with the numbers, e.g. “Week 3 is now 133% of its 4-week average (120%
              as planned)”. The weeks it affects say “Recent weeks were lighter than planned”.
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
              On the Today tab, tap <strong>Log…</strong> on a run (or the run itself) to log it: done or missed,
              how far you ran, and notes on how it went. It starts at the plan, so a run that went to plan is Log…,
              then Log. A logged run has <strong>Adjust</strong> to change it, and Undo log puts it back to
              planned. Runs you log in Not logged yet stay there until you leave Today.
            </p>
            <p>
              Elsewhere, tap an activity&apos;s status to cycle it: ○ planned, ✓ done, – missed. On a computer, a
              planned activity&apos;s status in the calendar appears when you point at it. A run marked done there
              is recorded as run to plan; if it went differently, tap the day and change what you ran. The plan
              stays as it was, and the run shows the plan after what you ran, e.g. 7 / 8 km.
            </p>
            <p>
              Each activity has notes, in the day editor and the log dialog: what the session is, e.g. “6 × 800 m at 5k pace”, or
              how it went. They show under the activity in its week, and Claude can read them.
            </p>
            <p>
              The stats count what you ran for done runs and leave missed runs out, so past weeks show the load
              you actually did and later weeks build on it. Once a week has runs marked done or missed, its
              summary shows what you ran against the plan, e.g. “35 km ran of 36 planned”.
            </p>
            <p>
              While a plan is under way, it opens at the Today tab, today has a dark top edge in the calendar,
              and the current week is labelled <strong>This week</strong>. Today follows your device&apos;s date.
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
            <Disclosure title="Connect from another app">
              <p>
                Buildweeks also works with ChatGPT, VS Code and Cursor, and with other apps that run on your computer.
                Add <code className="break-all">{mcpResource}</code> as an MCP server or connector in the app, then
                sign in to Buildweeks and select <strong>Allow</strong>. Other sites can&apos;t ask for access: an app
                that would send you anywhere else is stopped before the Allow page.
              </p>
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
              Each kind of run has its own colour, so you can see a week&apos;s shape at a glance. Planned runs
              are outlined with a coloured edge, and done runs filled in, so you can see how far through the plan
              you are. Missed runs and gym sessions, which don&apos;t count toward your running load, lose their
              colour behind a dashed outline.
            </p>
            <ul className="flex flex-wrap gap-2">
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-line border-l-easy bg-paper text-ink">Easy</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-line border-l-long bg-paper text-ink">Long run</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-line border-l-workout bg-paper text-ink">Workout</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-line border-l-race bg-paper text-ink">Race</li>
              <li className="px-2 py-0.5 rounded border border-l-[3px] border-easy-soft border-l-easy bg-easy-soft text-ink">Easy, done</li>
              <li className="px-2 py-0.5 rounded border border-dashed border-faint text-muted">Gym</li>
            </ul>
            <p>
              Amber and red mean a big step and a much bigger step, always with a ▲ or words as well.
              Yellow-green labels mark today and this week. A healthy plan looks calm.
            </p>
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
