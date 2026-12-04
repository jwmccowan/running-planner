# UI uplift: decisions to review

Calls made while building #86–#93 without checking in. Go through these before merging, then fold anything lasting into DESIGN.md, SPEC.md or PLAN.md and delete this file.

## #86 Colour roles

- **Tokens**: role colours are Tailwind theme colours in `app/globals.css` (`ink`, `intense`, `intense-soft`, `intense-ink`, `here`, `here-soft`, `warning`, `warning-soft`, `alert`, `alert-soft`), so components write `text-warning`, `bg-intense-soft`. Neutral structure stays on Tailwind's zinc scale rather than getting its own tokens. Links keep `text-blue-600` for now; only today/this week moved to `here`.
- **Warning amber** is amber-700 (`#b45309`), not amber-600, so amber text passes contrast on white.
- **Errors and destructive actions** (failed saves, delete buttons, form errors) stay red: they're risk, which is red's job.
- **Chronic distance of 0** (prior weeks of 0 km) with any running this week is an alert; 0 after 0 is neutral.
- **Words for levels**: "below range", "above the range" (amber, above 1.3× since #96), "well above the range" (red). In-range weeks say nothing.
- **Compact rows and phone card headers** have no room for words, so amber/red totals get a ▲ before the number, and every level is in the hover text and screen-reader text. "Below range" shows in words only in the expanded week and the chart's hover.
- **Percent easy** shows "· target 80%" after the number when below the target, and is amber below 70%.
- **Chart**: bars are grey (zinc-500) unless amber/red; the ideal range band is light grey; the longest-run line and dots are ink instead of blue. The legend gains an entry for amber/red weeks. The screen-reader table gains a "Load" column with the level in words.
- **Chips**: easy and long runs are light grey with ink text, long runs semibold; workouts and races are indigo (by run type, not by whether they have intense distance); gym has a dashed outline and no fill; missed runs are faded with a strike-through. Done runs no longer get a darker shade (the status mark shows it; see #87).
- **Home plan badges**: "Now" uses the `here` blue; upcoming and past are grey.
- **MCP `get_plan`** uses the same levels and words: "(+0% on 4-week average): in range", "below range", "above the range (warning)", and "(warning)" after a percent easy under 70%. The thresholds line lists the new levels.

## #87 Week panel and chips

- **Panel layout**: acute distance large, coloured by level, on a range bar (grey band = ideal range, tick = this week; the bar's scale runs to 1.25× the top of the range). Under it: "Ideal 22.8–37.1 km", each change on its own line ("+3% on last week", "+30% on 4-week average"), then the level in words. Then a 2-column grid: ran of planned (only once runs are logged), percent easy, chronic, longest run. Same component on phones.
- **"Chronic distance" is labelled "4-week average"** (or "2-week average" early in a plan) in the panel. The help page still explains it as chronic distance.
- **Longest run** reads "15 km" with "longest, +25% on 6 wks" under it; flagged runs get a ▲.
- **One help link** per panel, "What these mean", opening `/help#acute` in a new tab, next to Generate week….
- **Chip names**: a run still named its type's default ("Easy run", "Long run") shows the short type word ("Easy", "Long") in medium weight; custom names show as written. Hover text and the MCP still use the full name.
- **Short runs** read "7 / 8 km" (ran / planned, the plan dimmed). SPEC and the help page updated.
- **Status button**: lucide icons (○ planned, ✓ in a filled ink circle for done, ✗ missed), labelled with what it does ("Planned: mark done"). On desktop with a mouse, a planned activity's button appears on hover or keyboard focus; done and missed always show. Touch devices (no hover) always show it. Tests find it by `data-status`.
- **Day headings** are "Tue 8", and "Thu 10 · Today".

## #88 Headers

- **Site header** is white with a bottom border; the logo mark is ink. The account button shows initials in a grey circle and the first word of the user's Google name (the email when there's no name), and its accessible name is "Account: <email>". The email moved into the open menu, on desktop too.
- **Plan header**: Undo and Redo are icon buttons (lucide `Undo2`/`Redo2`, named "Undo"/"Redo", shortcuts in the hover text). Plan settings, Prior weeks and Edit blocks are in one ⋯ menu ("More actions") on desktop and phone. The menu closes on Escape or a click outside, like the account menu.
- **Leaving Edit blocks**: while the mode is on, a dark "Done editing blocks" pill shows in the header (and the menu item reads the same), since the mode's toggle is now hidden in a menu.
- **Focus after a menu dialog** returns to the ⋯ button, as the menu item it was opened from is gone.
- **Save state**: "✓ Saved" and "Saving…" in light grey; "⚠ Not saved" in red and medium weight.

## #89 This week on home

- **The card** shows: "This week · Week 2 of 8 · <plan>", what's been run this week of what's planned ("7 of 28 km"), a sparkline of the plan's weekly load (this week in blue, amber/red weeks in their colours), and "Today: Easy 6 km" — or "Next: Sat 19 · Parkrun 5 km" when nothing's on today, or "Nothing else planned." The whole card links to the plan, which opens at this week.
- **The plan list stays complete**: the plan under way is in the card and in the list, so the list is still the one place with every plan. With two plans under way, the card shows the first in the list's order.
- **Week stats on home now count prior weeks**, so the sparkline's colours match the plan page. (Totals didn't change: prior weeks only affect chronic distance.)
- **At the plan limit** the header says "2 of 2 plans, the most for now. Delete one to start another." instead of a disabled button with a tooltip.
- **New users** see only "Create your first plan" in the introduction; the header's "+ New plan" appears once there's a plan.

## #90 Block labels

- **Label**: a thin grey rule with "Block 3 · 4 weeks · 92 km" on its left. Distance counts weeks the same way as their totals (done runs as run, missed left out).
- **Block 1** gets a label at the top of the plan only once there's a second block; a plan with no bars has no labels.
- **Edit blocks**: the label becomes a draggable chip with a grip icon and an × ("Remove block"); block 1's label can't be dragged or removed. The "+ block" buttons between weeks show on hover or focus with a mouse, and always on phones. Block names are still for later.
- SPEC's Blocks section and the help page now describe labelled rules instead of grey bars.

## #91 Consent page

- The page shows the Buildweeks mark and name above the question, then "<app> wants to:" with three ticked lines (see your plans, their weeks, activities and notes; add, change, move and delete activities, saved straight away; know your name and email), what it can't do (create or delete plans, change settings), and that it can be disconnected from Account. "Signed in as …" stays.
- The logo SVG moved into a shared `LogoMark` component.
- Not checked by screenshot (it needs the OAuth flow); the MCP browser tests cover its text and buttons. Worth a look in the preview.

## #92 Dialogs

- **Day editor**: Type and Name have visible labels above their fields. A name that's still its type's default is shown blank with the default as the placeholder, so it follows the type when the type changes; saving a blank name stores the type's default ("Easy run", "Gym"). "Name can't be empty" is gone, since blank now means the default. Custom names are kept as typed.
- **Plan settings / New plan**: the chosen start date shows as "Mon, Dec 7, 2026" next to the picker, whose own format follows the browser.

## #93 Phone chart

- Each week's column is at least 28px wide on phones (14px on desktop, as before), so a 24-week plan scrolls inside the chart rather than squeezing into the screen.
- While the plan is under way, the chart opens scrolled so this week is in the middle (only when the chart actually scrolls; desktop usually fits). SPEC updated.

## #97 Volt brand and colour tokens

- **Tokens beyond the review's list**: the neutral scale needed more steps than paper/surface/line/ink/muted to keep today's look, so there's also `surface-soft` (zinc-50), `line-strong` (zinc-300), `ink-soft` (zinc-700, body text) and `faint` (zinc-400). Risk colours got `-line`, `-ink` and `alert-strong` (danger button hover).
- **Muted stays zinc-500** (#71717a), not the review's #52525b, so secondary text keeps its distance from body text.
- **Links**: a `link` utility (ink, 2px underline in `volt-strong` #a8cc12, ink underline on hover). Plain volt underlines were barely visible on white; the slightly deeper volt keeps them readable as links.
- **Primary button**: volt with ink text, `volt-strong` on hover. Danger buttons stay alert red with paper text.
- **Drop targets and focus outlines** are ink (they were blue). The "plan was reloaded" notice is neutral (surface, line), not blue.
- **`here` tokens stay** until #101 replaces them with volt labels, and the chart and home sparkline keep their current colours until #98.
- **Sign-in chart**: a made-up 12-week build drawn as static SVG beside the button, run weeks grey, this week volt, later weeks light, on the ideal-range band. Decorative (`aria-hidden`).

## #98 Load chart

- **Intense share on top of each bar**, indigo, solid for run and light for still to run, assuming the intense part of a week is run last (the chart can't know the order). The grey (or amber/red) part is the easy share only.
- **This week**: the column is tinted `volt/40` and its week number sits on a volt tag; "This week" joins the legend only while the plan is under way. No separate "This week" text tag under the column: it doesn't fit a 14px column.
- **Range band**: a new `range` token (#e4e4e7) with a `faint` hairline along the top of the range.
- **Home sparkline**: this week in volt unless it's a risk week, which stays amber or red.

## #99 Chips

- **Planned**: paper with a `line-strong` outline. **Done**: filled (`surface`, or `intense-soft` for workouts and races) with no outline. Every chip keeps a 1px border (transparent when filled) so planned and done chips are the same size.
- **Long runs**: a 3px ink left edge, planned or done, plus semibold. **Workouts and races**: a 3px indigo left edge when planned; the indigo fill replaces it when done.
- The help page's colour key shows the planned and done looks.

## #100 Easy/intense bar

- A 6px bar under the percent easy: `faint` grey for easy, indigo for intense, a 2px ink tick at `easyTargetPercent`. Hidden for screen readers (the number says it) and for weeks with no running. Same component on phones, since both use `WeekStats`.
- Skipped the review's "28 km easy · 5 km intense" line: the panel is already tall, and the intense km show on the chips.

## #101 Where you are

- **This week**: a volt pill with ink text after the date range, in the collapsed list, the expanded week and the phone card. The date goes back to ink. The pill may wrap the collapsed summary onto two lines in a narrow column; labelled beats compact here.
- **Today, expanded**: a 2px ink top edge on the day cell and a volt "Today" pill after the date, instead of the pale blue cell. **Collapsed**: just the ink top edge (and the "Today" title). **Phone day strip**: today's letter is a volt fill with an ink outline.
- **Home**: the "Now" badge and the "This week" heading are volt pills.
- The `here` tokens are gone; volt does the job. SPEC.md and the help page updated (the help page says "yellow-green", since users don't know "volt").

## #102 Copy

- Chronic: "26.5 km" over "4-week average". Ran: "12 of 35 km" over "ran".
- Long-run increases are whole percentages everywhere in the app (panel, chart, ▲ hover text), via `formatSignedPercent`. Edge case: an increase of 10.4% reads "+10%" but is amber, since the check uses the exact figure. MCP output keeps one decimal.
- "on 6 weeks", not "on 6 wks". The "(2 wks)" chronic note in SPEC.md was already gone from the panel.
- Phone: an open week's header total is hidden (`invisible`, so the row doesn't shift).
- Home: a plan with no running says "No runs yet".
- Chart legend: "Weeks over 1.3× / 1.4× the 4-week average", from the config.

## Review 3 follow-ups (https://claude.ai/artifact/45KqMG64QbdTx5XDSgBvPq)

No new tickets except #104: these polish #96–#102 before #95 merges.

- **This week in the chart**: no column tint. A 4px volt mark under this week's column, beside its volt week number, so the bar keeps its normal colours. The legend swatch matches.
- **Amber and red only for risk**: Generate week's "This replaces…" is ordinary text; the help page's "defaults, not advice" note is a neutral panel; Delete my account is a neutral panel with red kept for "It can't be undone." and the button. Kept red: Plan settings' delete-plan confirmation and the "activities outside the plan will be deleted" list, since both lose data. The unused `warning-soft/-line/-ink` tokens are gone.
- **Week panel**: the summary column stays its original width (widening it took about 30px from each day and wrapped the runs in an open week). Ran is one figure, "12 km" over "ran of 35 planned". The volt "This week" label sits on its own line above the date (no left margin), in the collapsed and expanded summary, so the date and distance stay on one line; on phones it stays beside the date.
- **Phone**: legend labels "Above range / well above" and "Long run up 10% / 30%" (numbers from the config; the hover line and help page have the rest). The gap under the chart is smaller (no bottom margin on phones, a 36px hint area). Today's day button is volt with a volt border, not ink. "5 km intense" shows only when part of the run is intense.
- **Home's next activity**: the next run this week, else the next activity of any kind (so gym leads only when no run is left this week, and next week's first activity after that). No "+ Gym" suffix. The "Now" tag is neutral (surface, ink, semibold) like Upcoming and Past, so only the This week card is volt.
- **Trial: light volt on this week** (`volt/10`): behind this week's chart column (as well as the volt mark), on the desktop week row, and full-bleed on the phone week card. This goes against DESIGN.md's "no volt-tinted surfaces"; if it stays, DESIGN.md needs an exception for this week.
