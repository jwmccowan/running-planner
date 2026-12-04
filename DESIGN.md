# Buildweeks — Design

How Buildweeks should look, read and behave. SPEC.md says what the app does; this says how it should feel. Read it before changing UI, copy, help text or MCP tool output.

Where the code and this document differ, this document wins: don't copy an existing pattern that contradicts it.

## What the app is

A week-by-week calendar under a load chart. That structure is right and stays. The point of every screen is to show how a change to one run ripples into the week and the weeks around it, so the numbers are the content and everything else gets out of their way.

- **Calm by default, loud only for risk.** A healthy plan should look quiet. When something stands out, it should be because it needs attention.
- **The plan is the hero, not the chrome.** Headers, menus and buttons are light. Actions used constantly (Undo, Redo) are easy to reach; actions used once per plan (Prior weeks, Plan settings, Edit blocks) live in a menu.
- **Numbers are figures, not prose.** Stats are set as a small grid: label small, value large. Don't write them as wrapped "Label: value (range)" lines.
- **Every number says what it compares with.** "+3% on last week", "+25% on 4-week average", never a bare "+25%". The week summary, the chart and MCP output must agree on the same number.
- **Only show what helps planning.** No counters nobody plans by ("Day #92"), no unlabelled percentages, no repeating the run type as the run's name. Days are headed by their date.
- **Defaults, not advice.** Thresholds come from `lib/config.ts` and are rules of thumb. Copy never presents them as medical or coaching advice, and never reads them as hard-coded numbers.

## Colour

Colour has one job each. Never reuse a signal colour for decoration or for a category.

| Colour          | Job                       | Where                                                     |
| --------------- | ------------------------- | --------------------------------------------------------- |
| Ink             | Content, and done         | Text, figures, the filled ✓, the long run's edge, today's top edge |
| Neutral greys   | Structure, ordinary runs  | Easy and long runs, borders, the ideal range band         |
| Indigo          | Intensity                 | Workouts, races, the intense share of a week              |
| Volt            | The brand, and where you are | The logo, the primary button, the "This week" and "Today" labels, this week's mark on the chart, link underlines |
| Amber, then red | Risk only                 | Long-run jumps, weeks above the range, failed saves, actions that lose data |

- Run types are told apart by weight, a type mark and the indigo for intense sessions, not by hue. A parkrun must not look like an alert, nor a long run like approval.
- Planned runs are open (an outline on paper) and done runs filled, like the chart's light and solid bars, so the plan shows progress. Long runs have an ink left edge; workouts and races an indigo edge when planned and an indigo fill when done.
- Gym sessions don't count toward load, so they recede (dashed outline).
- Amber and red are for risk to the runner, failed saves, and actions that lose data (deleting a plan or account, and only on the confirmation and its button). Something reversible is ordinary text, even when it replaces work ("You can undo it.").
- Green is not a reward colour. "Inside the range" is the normal state and looks normal.
- A week below the ideal range is usually a planned down week or a taper, not a risk: quiet outline and the words "below range", not red.
- Never colour alone: a warning also has a shape (▲) or words, because red and green are the pair many people can't tell apart.
- Volt (#c9ef2c) is always a fill with ink on it, never text or a thin line on white, where it can't be read. Panels stay neutral: no volt-tinted surfaces or columns (tried on this week and dropped), and no outlines around volt. Only this week and today get volt labels; other statuses (e.g. a plan's "Now") are neutral.
- Links are ink, underlined in a deeper volt (`link` in `globals.css`), since plain volt is too pale to see as a line.
- In compact places with no room for words (collapsed weeks, phone card headers), an amber or red total gets a ▲ before it, with the level in words for hover and screen readers.
- To people with red-green colour blindness volt reads pale yellow, close to amber. It stays apart by being much paler, and by words: "This week" and "Today" are always labelled, and risk always has its ▲.
- Define colours as role tokens in `app/globals.css` (paper, surface, line, ink, muted, volt, intense, warning, alert, …) and use only those: no Tailwind palette classes (`zinc-*`, `blue-*`, `bg-white`) in components, so dark mode is a second set of values.

## Voice

Write like a knowledgeable friend talking to a runner: plain, specific and honest. For example, Generate week's warning: "This replaces the 7 activities already in this week. You can undo it."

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

## Layout and interaction

- **Phones are first-class.** Phone week cards have one row per activity, day on the left, distance on the right and a full-height status button. Nothing scrolls the page sideways: wide content (the chart, long plans) scrolls inside its own container.
- **Open where the runner is.** While a plan is under way it opens at this week, and today is marked. On desktop the "This week" label sits on its own line above the week's dates, so the dates and distance never wrap in the narrow summary column; widen that column at the days' expense only if runs still fit on one line.
- **Edits are cheap and reversible.** Everything goes through undo, and autosave means there's no Save button. Save state is quiet ("Saved") and loud only when it fails.
- **Show quiet controls on hover and focus on desktop**, but always show them on phones, where there's no hover.
- **Dialogs**: visible labels on every field, the main action last, a clear suggestion with the reason for it (Generate week is the model).

## Accessibility

Every screen, new ones included:

- Dialogs are named, and focus returns to what opened them.
- The chart has a visually hidden table with the same numbers.
- Struck-through or abbreviated values have a full reading for screen readers and hover ("7 km, 8 km planned").
- Phone inputs are at least 16px so iOS doesn't zoom.
- `aria-current="date"` on today; status buttons say what they'll do.

## Checking visual changes

There are no screenshot tests (see PLAN.md). Check each visual change in the PR's Vercel preview at desktop and phone width, and describe what changed in the PR.
