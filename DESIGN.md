# Buildweeks — Design

How Buildweeks should look, read and behave. SPEC.md says what the app does; this says how it should feel. Read it before changing UI, copy, help text or MCP tool output.

Where the code and this document differ, this document wins: don't copy an existing pattern that contradicts it.

## What the app is

Each plan has three tabs. **Today** is for logging: today's runs, the days not logged yet (each run with Log…), and this week at a glance. **Plan** is for shaping weeks: a line per big step, the load chart, then a week-by-week calendar. **Insights** holds every other chart. One **week sheet** ties them together: the same figures and runs, opened from any of them. The point of every screen is to show how a change to one run ripples into the week and the weeks around it, so the numbers are the content and everything else gets out of their way.

- **Calm by default, loud only for big steps.** A healthy plan should look quiet. Run colours are soft tints and edges; when something stands out in amber or red, it should be because it's worth a second look.
- **The plan is the hero, not the chrome.** Headers, menus and buttons are light. Actions used constantly (Undo, Redo) are easy to reach; actions used once per plan (Prior weeks, Plan settings, Edit blocks) live in a menu.
- **Numbers are figures, not prose.** Stats are set as a small grid: label small, value large. Don't write them as wrapped "Label: value (range)" lines.
- **Every chart tells one story.** Its title is a name ("Long run"), not a question; the line above it gives the answer, label small and figure large ("This week **12 km** builds to 19 km by week 13"). The Plan tab has the load chart only; every other chart is on Insights.
- **Every number says what it compares with.** "+3% on last week", "+25% on 4-week average", never a bare "+25%". The week summary, the chart and MCP output must agree on the same number.
- **Only show what helps planning.** No counters nobody plans by ("Day #92"), no unlabelled percentages, no repeating the run type as the run's name. Days are headed by their date.
- **Defaults, not advice.** Thresholds come from `lib/config.ts` and are rules of thumb. Copy never presents them as medical or coaching advice, and never reads them as hard-coded numbers.
- **Analysis, not coaching.** The app shows how a plan builds and what a change does to it; the runner decides what to run. Generated weeks are a shortcut to the runner's own plan, not a programme that adapts to them.
- **Staying healthy, not performance.** No pace, race predictions, personal bests or streaks. Volt marks where you are, never achievement.
- **Missed runs show their effect, not a score.** No completion percentages, "missed" counts or streaks, and no colour on a missed run. When a missed run makes a later week a bigger step, that week says so, with the numbers (see [Missed runs](#missed-runs)).

## Colour

Colour has one job each. Never reuse a signal colour for decoration or for a category.

| Colour          | Job                       | Where                                                     |
| --------------- | ------------------------- | --------------------------------------------------------- |
| Ink             | Content, and done         | Text, figures, the filled ✓, today's top edge, the long-run line |
| Neutral greys   | Structure                 | Borders, the ideal range band, what's been run in charts (solid) and what's to come (pale) |
| Run types       | Telling runs apart        | Easy sky `#5eaceb`, long teal `#29a987`, workout violet `#7a52cf`, race raspberry `#b8437f`: run chips, the mix and easy charts; the intense share of a week uses workout violet |
| Volt            | The brand, and where you are | The logo, the primary button, the "This week" and "Today" labels, this week's bar and mark on the charts, link underlines |
| Amber, then red | Big steps only            | Weeks above the range, long-run jumps, failed saves, actions that lose data |

- Run types are told apart by hue. The four were searched for, not picked by eye: they stay clear of amber, red and volt, and every pair stays distinguishable with protanopia or deuteranopia (closest pair ΔE 9.3 simulated, 15.8 with full colour vision), so any two can sit side by side in a week. A parkrun must not look like a big step: no run type is orange, red or yellow-green.
- Each type has three steps: the colour (an edge, a chart bar for what's been run), `-soft` (a done run's fill) and `-pale` (a week still to come in a chart). Easy and long are under 3:1 on white, so a run's name and distance are always ink text beside the colour, and charts have a key and a hidden table.
- Fill carries status: a planned run is an outline with a 3px left edge in its colour, a done run is filled with its `-soft` tint, and a missed run loses its colour behind a dashed grey outline, like gym.
- Gym sessions don't count toward load, so they recede (dashed outline).
- Amber and red are for big steps, failed saves, and actions that lose data (deleting a plan or account, and only on the confirmation and its button). Something reversible is ordinary text, even when it replaces work ("You can undo it.").
- Green is not a reward colour. "Inside the range" is the normal state and looks normal.
- A week below the ideal range is usually a planned down week or a taper: plain text and the words "below your range", not red.
- Never colour alone: a big step also has a shape (▲) or words, because red and green are the pair many people can't tell apart.
- Volt (#c9ef2c) is always a fill with dark ink (`on-volt`, dark in both modes) on it, never text or a thin line on white, where it can't be read. Panels stay neutral: no volt-tinted surfaces or columns (tried on this week and dropped), and no outlines around volt. Only this week and today get volt labels; other statuses (e.g. a plan's "Now") are neutral.
- Links are ink, underlined in a deeper volt (`link` in `globals.css`), since plain volt is too pale to see as a line.
- In compact places with no room for words (calendar rows, phone card headers), an amber or red total gets a ▲ before it, with the level in words for hover and screen readers.
- To people with red-green colour blindness volt reads pale yellow, close to amber. It stays apart by being much paler, and by words: "This week" and "Today" are always labelled, and a big step always has its ▲.
- Define colours as role tokens in `app/globals.css` (paper, surface, line, ink, muted, volt, easy, long, workout, race, warning, alert, …) and use only those: no Tailwind palette classes (`zinc-*`, `blue-*`, `bg-white`) in components, so Night is a second set of values.

### Day and Night

By default the app follows the system's light or dark setting (Auto): Day when the phone or computer is light, Night when it's dark. Runners check a plan in daylight, where a dark screen washes out, and in the dark, where a white one glares, and most phones already switch for them. **Appearance** in the account menu (Auto, Day, Night) overrides it for anyone who wants one mode all the time. The choice is per device, like the system setting it replaces, and applies before the page paints, so it never flashes the other mode.

Night keeps every role and every job above. The greys flip, keeping Day's steps (a line, a bar still to come and a bar that's been run stand off the page by as much as by day). Volt and the four run-type colours stay as they are, so a long run is the same teal at night; their tints are mixed into the dark page instead of white. Amber and red are lifted to read as text on the page, and stay as far from the run types with protanopia or deuteranopia as the run types are from each other.

| Token | Role | Day | Night |
| ----- | ---- | --- | ----- |
| `paper` | The page | `#ffffff` | `#18181b` |
| `raised` | Menus, dialogs and the phone's week sheet | `#ffffff` | `#1f1f23` |
| `surface` | Quiet panels, hover | `#f4f4f5` | `#27272a` |
| `line` | Borders, rules | `#e4e4e7` | `#2e2e33` |
| `ink` | Content, and done | `#18181b` | `#fafafa` |
| `muted` | Secondary text | `#71717a` | `#a1a1aa` |
| `done` / `future` | Run, and still to come, in charts | `#71717a` / `#d4d4d8` | `#8a8a93` / `#46464c` |
| `volt` | The brand, and where you are | `#c9ef2c` | `#c9ef2c` |
| `easy`, `long`, `workout`, `race` | Run types | as Day | as Day |
| `easy-soft` | A done run's fill (each type has one) | `#e5f2fc` | `#253342` |
| `warning` | Amber: a big step | `#b45309` | `#f59e0b` |
| `alert` | Red: a much bigger step, failed saves, data loss | `#dc2626` | `#fd536a` |
| `scrim` | Behind a dialog or the phone's week sheet | ink at 40% | black at 60% |

`app/globals.css` has the full set (every step of each); this table is the shape of it.

- Things that float (menus, dialogs, the phone's week sheet) use `raised`, lighter than the page at night, where their shadow can't be seen; menus keep their border.
- Don't put `ink` or `paper` at an opacity on something that must stay dark or light in both modes: `ink` is light at night. A backdrop is `scrim`, not `ink/40`, which would turn white. A hover tint of `ink/10` is fine: it darkens by day and lightens at night, as a hover should.
- Text on a filled colour is `on-volt` on volt (dark in both modes) and `paper` on ink or red, which flip with them and stay readable.

## Voice

Write like a knowledgeable friend talking to a runner: plain, specific and honest. Professional and supportive: not coddling, not clinical, not alarming. For example, Generate week's warning: "This replaces the 7 activities already in this week. You can undo it."

- **Say what will happen, with the real numbers.** "This replaces the 7 activities already in this week", not "Are you sure?".
- **Say how to get back.** If something can be undone, say so. If it can't, say what is lost.
- **Explain why, briefly, when a rule might surprise.** "So a single down week doesn't hold you back."
- **Use the runner's words**: run, week, long run, easy, workout, done, missed, planned, ran. Avoid jargon the UI doesn't need; acute and chronic distance are the exceptions, and the help page explains them.
- **Short sentences, no filler.** No "Oops!", exclamation marks, emoji or cheerleading ("Great job!"). No blame ("You entered an invalid date"): say what's needed ("Start date must be a Monday.").
- **Hedge honestly about training science.** The acute:chronic ratio is "a popular but debated guideline. Treat it as a prompt to think, not a rule."
- **Sentence case** for headings, buttons and labels. Buttons are verbs or the thing they open ("Generate week…", "Prior weeks"); an ellipsis means the button opens a dialog. In-progress labels end in "…" ("Saving…", "Deleting…").
- **Spelling**: British ("colour", "organising"). Dates in the app's format from `lib/format.ts` ("Feb 9", "Mon, Feb 9, 2026"), never the browser's numeric date. Distances in km with a space ("7 km"), from `formatDistance`. Percentages are whole ("+9%") and words aren't abbreviated ("6 weeks", not "6 wks").
- **Examples in quotes, with "e.g."**, as in "e.g. “6 × 800 m at 5k pace”". Use curly quotes and real symbols (×, –, —, …) in copy.
- **Claude-facing text** (MCP tool descriptions and output) is compact, plain text in the same voice, not raw JSON, and uses the same words and numbers as the UI.

### Big steps

Amber and red mark a big step, and the words describe the change, not a danger. A 12% longer long run is worth a second look, and the copy should say exactly that much.

- **Describe the change, not the danger.** Steps, jumps, how fast a plan builds. Not "risk", "danger", "safe", "injury" or "warning" in the app's words; `warning` and `alert` stay as names in the code.
- **Scale the words to the step, calmly.** Amber is "a big step", red "a much bigger step". The ▲ and the colour carry the weight.
- **Give the number that fits.** "17.5 km keeps it within 10%." It's arithmetic, not coaching, and turns a flag into something to act on.
- **Leave the decision with the runner.** No "you should" or "reduce this": state the step and the number that fits, and stop.
- **Thresholds are norms, not limits.** "These are rules of thumb. Going past one is worth a second look, not a reason to stop."

| Too soft | Too clinical | About right |
| -------- | ------------ | ----------- |
| "Don't worry, a little extra is fine!" | "Acute:chronic ratio 1.34 exceeds threshold." | "Week 9 is a big step: 52 km against your usual 38. 49.5 km keeps it within your range." |

### Missed runs

A missed run is neither good nor bad, but it changes the numbers: it lowers the next 4-week averages, so later weeks become bigger steps. Say how, plainly, without blame or comfort.

- **What was run is a fact.** "13 km ran of 36 planned", in neutral colours.
- **Show the effect on the weeks ahead**, compared with the plan as written: "Week 3 is now 133% of its 4-week average (120% as planned): a big step. 37 km keeps it within your range." That needs the 4-week average as planned, the same sum run on the planned distances.
- **Say it once, where it happened**: one line in the week where the run was marked missed, and only if it changes something. The weeks it affects give the reason with their ▲: "Recent weeks were lighter than planned."
- **Never** reassure ("That's okay!"), blame ("You missed 3 runs"), list misses as a tally, or hide the effect to spare feelings.

## Layout and interaction

- **Three tabs per plan.** Today (`/plans/3/today`), Plan (`/plans/3`) and Insights (`/plans/3/insights`). On a laptop they're a segmented control in the plan header; on a phone a tab bar at the bottom, in reach of a thumb, with a volt mark on the current tab. A plan under way opens at Today from home; others open at Plan.
- **One week sheet everywhere.** Four figures (ran or planned, against the last four, long run, easy), the effect of a missed run, the week's big steps with the distance that fits and "Why?", then every run with its status button and a strip to edit any day. On a laptop it's a panel on the right of every tab, the same width and place on all three, never a modal, so the weeks stay in view; it keeps its week as you switch tabs. On a phone it slides up over the tab that opened it, and closes back to it. ‹ and › step to the weeks either side and This week goes back to it, so you can look around without going back to the calendar. One component, so the figures can't drift apart.
- **The address says what's open.** `?week=9` opens a week's sheet on any tab, `?day=2027-01-24` the day editor over its week; a day names its week, so the address has one or the other, never both. Closing goes Back when the app opened it, else to the week. A link to a chart adds its id (`#long-run`).
- **Phones are first-class.** Phone week cards have one row per activity, day on the left and the run in its colour; tapping a card opens the week sheet, where each run has a full-height status button. Nothing scrolls the page sideways: wide content (long plans in a chart) scrolls inside its own container.
- **Open where the runner is.** While a plan is under way the Plan tab opens at this week, and today is marked. The calendar's summary column holds "This week" on its own line above the week's dates, so the dates and distance never wrap.
- **Edits are cheap and reversible.** Everything goes through undo, and autosave means there's no Save button. Save state is quiet ("Saved") and loud only when it fails. Undo works across tabs: the plan lives in the tabs' shared layout.
- **Show quiet controls on hover and focus on desktop**, but always show them on phones, where there's no hover.
- **Dialogs**: visible labels on every field, the main action last, a clear suggestion with the reason for it (Generate week is the model).

## Accessibility

Every screen, new ones included:

- Dialogs are named, and focus returns to what opened them.
- The load chart has a visually hidden table with the same numbers, and every chart's weeks are buttons named with that week's numbers, one tab stop per chart (arrow keys move between weeks).
- Struck-through or abbreviated values have a full reading for screen readers and hover ("7 km, 8 km planned").
- Phone inputs are at least 16px so iOS doesn't zoom.
- `aria-current="date"` on today; status buttons say what they'll do.

## Checking visual changes

There are no screenshot tests (see PLAN.md). Check each visual change in the PR's Vercel preview at desktop and phone width, in both Day and Night (switch the system's appearance, or emulate it in the browser's dev tools), and describe what changed in the PR.
