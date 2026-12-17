# Buildweeks — Product Spec

## Purpose

A personal web app for planning running training. The core value is seeing how changes to individual workouts ripple through weekly and multi-week stats — especially volume, intensity balance, and safe load progression.

## Domain Model

### Activity

A single workout on a single day.

| Field            | Type     | Description                                              |
| ---------------- | -------- | -------------------------------------------------------- |
| `id`             | string   | Unique identifier                                        |
| `name`           | string   | Display name, e.g. "6km easy run", "5km parkrun"         |
| `date`           | string   | ISO date (YYYY-MM-DD)                                    |
| `type`           | enum     | `"run"` \| `"gym"`                                       |
| `runType`        | enum     | `"easy"` \| `"workout"` \| `"long"` \| `"race"`, on runs only |
| `distance`       | number   | Total distance in km, on runs only                       |
| `intenseDistance` | number   | Portion of distance that is intense (km), on runs only. 0 for easy runs |
| `status`         | enum     | `"completed"` \| `"missed"`, or unset while planned      |
| `actual`         | object   | `{ distance, intenseDistance }` actually run (km), on done runs only |
| `notes`          | string   | Free text, up to 1000 characters: the session's details or how it went. Unset when empty |

- Only activities with `type: "run"` count toward running volume. Gym sessions have no distance at all.
- `intenseDistance` is always <= `distance`.
- `distance` and `intenseDistance` are the plan. Marking a run done records `actual` as the plan; changing it afterwards (e.g. 7 km instead of 8) leaves the plan as it was, and so does changing the plan. A run that's no longer done loses its `actual`.
- Easy distance is derived: `distance - intenseDistance`.
- A day can have multiple activities (e.g. "Gym + 6km" = one gym activity + one run activity).

### Week

A Monday-to-Sunday window. A plan's weeks are `weekCount` consecutive weeks starting at `startDate`; they are not stored separately, and weeks with no activities still appear.

### Plan

The top-level object. Activities are grouped into the plan's weeks by their date.

| Field                  | Type       | Description                                                               |
| ---------------------- | ---------- | ------------------------------------------------------------------------- |
| `id`                   | string     | Unique identifier                                                         |
| `name`                 | string     | Display name, e.g. "2027 Summer build"                                    |
| `startDate`            | string     | ISO date of the plan's first Monday                                       |
| `weekCount`            | number     | Number of weeks in the plan                                               |
| `activities`           | Activity[] | Flat list of all activities in the plan                                   |
| `priorWeeklyDistances` | number[]   | Up to 4 weekly totals (km) before `startDate`, oldest first               |
| `priorLongestRun`      | number \| null | Longest run (km) in the 6 weeks before `startDate`, if known          |
| `blockStarts`          | string[]   | ISO Mondays where a new block begins (see [Blocks](#blocks))              |

- `name`, `startDate` and `weekCount` are edited from the **Plan settings** dialog, in the plan's menu. Changing the start date can either move the activities and blocks with it, or leave them on their dates (adding or removing weeks at the start, with the end date fixed). Activities that end up outside the plan's weeks are deleted after a warning; block bars outside the plan are dropped.
- `priorWeeklyDistances` and `priorLongestRun` give the early weeks enough history for chronic distance and the longest run check. Both are edited from the **Prior weeks** dialog, in the plan's menu.

## Calculations

All calculations operate on **running activities only** (type: "run"). Done runs count their `actual` distances, missed runs don't count, and the rest count as planned, so past weeks show what was run and later weeks build on it.

### Weekly stats

| Stat               | Formula                                                    |
| ------------------ | ---------------------------------------------------------- |
| Acute distance     | Sum of `distance` for the week                             |
| Intense distance   | Sum of `intenseDistance` for the week                       |
| Easy distance      | Acute distance − Intense distance                          |
| Percent easy       | Easy distance / Acute distance × 100                       |
| Longest run        | Max `distance` among runs in the week                      |

### Multi-week stats

| Stat                      | Formula                                                        |
| ------------------------- | -------------------------------------------------------------- |
| Chronic distance          | Average of acute distance over the previous 4 weeks            |
| Chronic distance as planned | The same average of planned distance (every run as planned, missed ones included) |
| Ideal acute range (low)   | Chronic distance × 0.8                                         |
| Ideal acute range (high)  | Chronic distance × 1.3                                         |
| Week-over-week change     | (Current acute − Previous acute) / Previous acute × 100        |
| Acute vs chronic change   | (Current acute − Chronic distance) / Chronic distance × 100    |
| Longest run vs prev week  | Current longest − Previous week's longest                      |
| Longest run vs 4-wk avg   | Current longest − Average of longest runs over previous 4 weeks |

- "Previous weeks" include the plan's prior weekly distances, so week 1 can have history.
- With fewer than 4 earlier weeks, chronic distance averages those that exist and the summary says how many (e.g. "(2 wks)").
- With no earlier weeks, chronic distance, the ideal range and the acute-vs-chronic change are shown as "—", acute distance isn't coloured, and week 1 prompts to add prior weeks (until both the weekly distances and the longest run are set).

### Longest run check

Each run is compared with the longest run in the 6 weeks (42 days) before its date:

| Stat              | Formula                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| Previous longest  | Max `distance` of runs on the 42 days before the run (earlier days only) |
| Increase          | (Run distance − Previous longest) / Previous longest × 100             |

- For runs whose 6-week window starts before the plan, `priorLongestRun` counts as one of the earlier runs.
- Missed runs and runs of 0 km aren't checked and don't count as earlier runs. Races aren't checked (a race is the distance it is) but count as earlier runs. A run with no earlier runs (and no prior longest run) isn't checked.
- Over 10% is a **warning**, "a big step" (amber ▲ on the run), over 30% an **alert**, "a much bigger step" (red ▲). Exactly 10% or 30% doesn't count.
- An increase of 1 km or less is never flagged, so small steps on short runs (4.5 → 5.5 km is +22%) don't get a ▲.
- The week summary shows the week's longest run with its increase: uncoloured within 10% or when it isn't checked, amber for a warning, red for an alert.

### Configuration

The following values should be defined centrally so they're easy to change:

| Parameter          | Default | Description                              |
| ------------------ | ------- | ---------------------------------------- |
| `chronicWeeks`     | 4       | Number of weeks for chronic load average |
| `acuteRangeLow`    | 0.8     | Lower multiplier for ideal acute range   |
| `acuteRangeHigh`   | 1.3     | Upper multiplier for ideal acute range   |
| `acuteRangeWarning` | 1.3    | Multiplier above which acute distance is a warning |
| `acuteRangeAlert`  | 1.4     | Multiplier above which acute distance is an alert |
| `easyTargetPercent` | 80     | Percent easy a week aims for             |
| `easyWarningPercent` | 70    | Percent easy below which a week is a warning |
| `longRunLookbackWeeks` | 6   | Weeks a run is compared against          |
| `longRunWarningPercent` | 10 | Increase above which a run is a warning  |
| `longRunAlertPercent` | 30   | Increase above which a run is an alert   |
| `longRunMinFlaggedKm` | 1 | Increase (km) at or below which a run isn't flagged |
| `generatedIncreasePercent` | 7.5 | Suggested target for a generated week: increase on the bigger of the last two weeks |

## Views

Every view is Day or Night (see DESIGN.md). **Appearance** in the account menu chooses Auto (the default: follow the system's light or dark setting), Day or Night. The choice is remembered on that device and applied before the page paints.

### Home

Lists the user's plans (current and upcoming soonest first, then past ones), each with its dates, length and total distance ("No runs yet" with none). While a plan is under way, a **This week** card above the list shows the week's ran vs planned distance, a sparkline of the plan's weekly load, and today's activities, or else the next run this week (gym only when no run is left this week, then the next activity of any kind). A plan under way opens at its Today tab; others at Plan. At the plan limit, the header says so in words instead of offering New plan.

### A plan's tabs

Each plan has three tabs, sharing one header (name, dates, Undo, Redo, the ⋯ menu, save state) and one plan: switching tabs keeps unsaved edits and the undo history.

| Tab      | Address              | What's there |
| -------- | -------------------- | ------------ |
| Today    | `/plans/:id/today`   | Today's activities and the days before today not logged yet, each with Log… (see [Logging on Today](#logging-on-today)), this week (in the week panel on a laptop, a card on a phone) and the next run, which links to its week in the Plan tab (`?week=`). Before the plan starts or after it ends, it says when |
| Plan     | `/plans/:id`         | A line per big step (up to 3, linking to Insights), the load chart, then the calendar |
| Insights | `/plans/:id/insights`| What you've run, blocks, big steps (a list), against the last four, long run, easy and intense, run types |

On a laptop the tabs are in the header; on a phone they're a bar at the bottom of the screen.

`?week=9` on any tab opens week 9's **week sheet**; `?day=2027-01-24` opens the day editor (over its week). A day names its week, so only one is set: with both, the day wins and the address drops the week. On a laptop the sheet is a panel on the right of every tab, in the same place on all three, showing the week in the address, else this week while the plan is under way, else week 1; it keeps its week as you switch tabs, and choosing another week replaces the address. On a phone it's a sheet over the tab, Back closes it, and so do Close, Escape and tapping outside it. Closing the day editor goes Back when the app opened it, or else to its week.

### The week sheet

- The week's number and dates, with ‹ and › to move to the week before and after (turned off at the plan's first and last weeks), and **This week** to go back to it when the plan is under way and another week is shown. On Plan, the calendar scrolls to the week if it isn't in view
- **Ran** (with "of 36 km planned", and "35 km if the rest goes to plan" in the current week) once a week has runs marked done or missed, or in the current week; else **Planned** with its change on last week
- **Against the last four**: acute distance as a percentage of chronic distance, with chronic distance and the words for the level ("inside your range", "above your range by 2.2 km", "below your range"), and "120% as planned" when the weeks before were lighter than planned by 5 points or more. "Against the last 2 weeks" with less history; "—" with none, and week 1 prompts to add prior weeks
- **Long run**, with its share of the week's distance ("39% of the week") and its increase on the last 6 weeks
- **Easy**: percent easy, with the 80% target
- The effect of missed runs (see below), the week's big steps with the distance that fits and "Why?" (a link to the chart in Insights), every activity with its status button (tapping one opens its day), a strip to edit any day, and **Generate week…** (turned off, with the reason, once the week has runs marked done or missed)

### Big steps

A week whose acute distance is above 1.3× chronic distance (amber, "a big step") or 1.4× (red, "a much bigger step"), and a week whose longest run is flagged by the longest run check. Each says the distance that fits: the top of the range for a week ("49 km keeps it within your range"), or the longest run's previous longest plus 10% or 1 km, whichever is more, for a long run ("17.5 km keeps it within 10%"), rounded down to 0.5 km. A week that's a bigger step than it would have been as planned also says "Recent weeks were 12 km lighter than planned; as planned it was 120%".

### Missed runs

A week where less was run than planned (runs missed or shorter, by more than 0.5 km) gets one line when it makes any of the next 4 weeks a bigger step than planned (up to the next week that was short itself, which says its own): "Sunday's 12 km missed. Week 5 is now 133% of its 4-week average (120% as planned): a big step. 35 km keeps it within your range." Later affected weeks are listed after it.

### Calendar (Plan tab)

On a laptop, one row per week: a summary column (this week's volt label, the dates, the week's total with a ▲ for a big step, a ▲ for a long run that's one, and for the current week "13 of 35 km" once runs are logged), then Mon–Sun with each day's activities as small chips (type and distance). Clicking a row opens its week in the panel; clicking a day opens its editor; activities can be dragged to another day, and their status button shows on hover. Today's day has an ink top edge, and the weekday row sticks under the header.

On a phone, one card per week with its activities as rows; tapping a card opens the week sheet.

While the plan is under way (today is between its first Monday and last Sunday, by the browser's date), the current week is labelled **This week** in volt, and the Plan tab scrolls to it if it isn't already in view, each time you come to the tab. With a week in the address (e.g. from Today's Next), it scrolls to that week instead.

Colour coding (see DESIGN.md: neutral, then amber and red for big steps):
- Acute distance: neutral up to 1.3× chronic distance, **amber** above 1.3× up to 1.4×, **red** above 1.4×. Above the range, the words say by how much, e.g. "above your range by 2.2 km" or "well above your range by 8 km". Below the range (under 0.8×) is neutral with the words "below your range": it's usually a down week or a taper
- Percent easy: neutral at 70% or more, **amber** below 70%, never red. Below the 80% target it says so in words
- Longest run: neutral within 10% of the previous 6 weeks, **amber** above 10%, **red** above 30%
- Runs over 10% or 30% get an amber or red ▲ in the calendar, with the numbers on hover

Runs are coloured by type (DESIGN.md): planned is an outline with a coloured left edge, done is filled with the type's tint, missed and gym are dashed grey.

### Load chart (Plan tab)

Above the calendar, one column per week: acute distance as a bar on the ideal acute range (a shaded band). Past weeks are solid grey, weeks to come pale, this week volt with a "This week" tag; a big step is amber or red (pale in the future) with a ▲. Where a past or current week ran less than planned, a light bar behind shows the plan. The peak week and this week are labelled with their distance; hovering a week labels it instead. The line above the chart gives the answer: this week's distance, its level, what's been run so far, the peak and where the big steps are (or the peak week, before the plan starts and after it ends). Clicking a week opens it; on a phone each week is at least 28px wide, longer plans scroll inside the chart, and it opens scrolled to this week. A visually hidden table gives screen readers the same numbers.

### Insights charts

Every chart has one column per week, aligned, so hovering a week marks it in all of them and clicking opens its sheet. Each has a key where colours need one, and the line above gives its answer.

| Chart | Shows | The answer above it |
| ----- | ----- | ------------------- |
| What you've run | Ran (solid), still to run (pale), this week volt; a light bar behind where you ran less | Ran so far of planned, and how many later weeks lighter weeks made bigger steps; or the plan's total before anything's logged |
| Blocks | One bar per block, as wide as its weeks, as high as its average week | First block's average week → last block's, and any block lighter than the one before |
| Big steps | A list: the week, the step, why, and the distance that fits | How many, in which weeks; "None" when there aren't any |
| Against the last four | Each week as a percentage of its 4-week average on the 80–130% band; hollow dots show it as planned | This week's percentage while under way; otherwise how many weeks were inside the range |
| Long run | The longest run each week as a line (grey for what's to come), ▲ on big steps, races as a diamond and a dashed line at the race's distance | This week's long run and where it builds to |
| Easy and intense | Each week's easy and intense shares, with the 80% target | Percent easy across the plan, weeks under target |
| Run types | Distance by run type, stacked, in the run-type colours | Long runs' share of all distance |

### Editing

Clicking a day (in the calendar, or a run or day in the week sheet) opens an editor for that day's activities. The user can:

- Change distance, intense distance, name, type
- Write notes: what the session is (e.g. "6 × 800 m at 5k pace") or how it went. They show under the activity in the week sheet and on a phone's week card (one line), and in full on hover
- For a run marked done, change what was run (distance and intense distance) next to the plan
- Add or remove activities on that day

The status button on each activity cycles planned → done → missed, and is labelled with what it will do (e.g. "Planned: mark done"). In the calendar a planned activity's button shows on hover and focus only (done and missed always show); in the week sheet every activity has a round status button. Done logs the run as planned; a run that went differently is edited in the day editor. On the Today tab, activities are logged with the log dialog instead (see [Logging on Today](#logging-on-today)). A done run whose distance differs from the plan shows what was run, then the plan, e.g. "River loop 7 / 8 km"; screen readers and the hover text get "7 km, 8 km planned". A run that wasn't planned is added in the day editor and logged the same way.

### Logging on Today

The Today tab lists today's activities, then **Not logged yet**: the activities before today that aren't logged, grouped by day, oldest first, up to 3 days ("2 more days not logged" beyond them; "Everything before today is logged." with none). Each activity is a row: the run (as in the week sheet, with its notes underneath), and **Log…**, or once logged a ✓ (done) and **Adjust**. Only the first Log… on the page is volt: today's first activity still to log, or else the oldest before today. Tapping the run opens the same dialog as Log….

- Today's logged activities stay all day. One logged in Not logged yet stays where it is until you leave Today, so nothing moves while you work through the days; the next day not logged appears below.
- **The log dialog**: titled with the activity's name, e.g. "Long run", and described with its day and plan ("Sun, Nov 29 · planned 18 km", or "· gym"). **Done** or **Missed**, starting at the activity's status, or Done. For a done run, **Ran (km)**, starting at what was run or the plan, with "As planned", "2 km under plan" or "1 km over plan" under it, and **Intense (km)** when the run has intense distance. **Notes**, starting with the activity's notes so you add to them ("How it went, e.g. “felt strong, last km quick”", or "What happened, e.g. “sore calf”" when missed). Then Cancel and **Log**; for an activity already logged, **Undo log** (back to planned), Cancel and **Save**.
- Same checks as the day editor: distance run 0–300 km, intense distance run no more than distance run. Logging is one undoable edit, and autosaves like any other.
- On a phone the dialog slides up from the bottom, like the week sheet; on a laptop it's centred, and the week panel beside the list updates as you log.
- Log… and Adjust name what they act on ("Easy, Tue, Dec 1: log", "Long run, Sun, Nov 29: adjust"), and focus returns to that button when the dialog closes.

All stats update live as edits are made.

Edits save themselves about a second after the last one (undo and redo too), so a run of quick edits is one save. The plan header shows **Saving…**, **Saved** or **Not saved** in place of a Save button. Saves go one at a time with the version check:

- Leaving the plan (a link, Back, signing out) or hiding the page (switching apps on a phone) saves straight away; signing out waits for the save. Reloading or closing the tab while a save is pending asks first
- A failed save keeps the edits with a **Retry** banner; the next edit also tries again. Leaving the plan then asks first
- A conflict (the plan was saved elsewhere, e.g. by Claude or another tab) stops saving, with a banner to reload
- Coming back to the plan (the tab is shown or its window focused again) checks for a newer version saved elsewhere. With nothing unsaved and no dialog open, the newer plan replaces the one on screen, with a notice, and undo starts again from it (undoing would otherwise bring back the old plan). Unsaved edits are kept instead, and their save finds the conflict

### Generating a week

The week sheet has **Generate week…**, which fills the week with runs. The user picks the number of runs (1–6, default 4) and a weekly distance, prefilled with the bigger of the last two weeks plus 7.5%, capped at the top of the ideal acute range (chronic distance × 1.3), and blank with no history. Taking the bigger of two weeks means a single down week doesn't pull the next week down; the cap stops a week from growing too far past what the runner is used to. Prior weekly distances count as earlier weeks.

The long run, and the medium and easy runs with a share, get their share of the week; the workout is its intense part plus a warm-up and cool-down; and runs with no share split what's left evenly. There's no adjustment for history: the week summary and long-run check already flag a week or run that grows too fast.

| Runs | Long (Sun) | Workout | Medium (Tue) | Easy |
| ---- | ---------- | ------- | ------------ | ---- |
| 1    | 100%       |         |              | |
| 2    | 55%        |         |              | 45% (Wed) |
| 3    | 47%        | Wed     |              | the rest (Fri) |
| 4    | 35%        | Fri     | the rest     | 18% (Thu) |
| 5    | 32%        | Wed     | 20%          | the rest, split evenly (Fri, Sat) |
| 6    | 32%        | Wed     |              | the rest, split evenly (Tue, Thu, Fri, Sat) |

With 43 km, that's 10 (7 intense), 13 and 20 km for 3 runs; 11, 8, 9 (6) and 15 km for 4; 8, 9 (6), 6, 6 and 14 km for 5.

- **Long run**: with few runs it takes a big share, since there's little else to spread the week over; from 4 runs it's about a third, and dips a little at 5 and 6 so the other runs keep a useful length.
- **Medium run**: at 4 and 5 runs, an easy run of over half the long run gives the week a shape between the long run and the short runs. At 6 runs the workout does that, and the rest are easy, since 6 runs is mostly a quick way to fill a week.
- **Workout**: its intense part is 15% of the week. The warm-up and cool-down are 1 km each (intense part under 5 km), 1.5 km (under 9 km) or 2 km, and never longer than the intense part, so a tiny week's workout doesn't outgrow it. With them, a workout is about 20–23% of the week, and the week is about 85% easy.
- Distances are multiples of 0.5 km and add up exactly to the target (rounded to 0.5 km). Each run gets its distance rounded down, and the leftover goes to the runs that lost the most to rounding; in a week too small for its runs, a run left with nothing gets 0.5 km from the longest. Runs of 8 km or more are then rounded down to whole km (so an out-and-back turns at a whole km), and each spare 0.5 km goes to the first of: a 7.5 km run, the shortest run it makes whole, the shortest run under 8 km, the shortest run.
- Generating replaces every activity in the week, gym included. The dialog warns first if there are any. It's one undoable edit, and the runs can be moved or edited like any others.
- A week with activities marked done or missed can't be generated, so what was run isn't lost; the dialog says so.

## Connecting Claude (MCP)

Users can connect Buildweeks to their own Claude (claude.ai, Claude Desktop, Claude Code) and ask about their plans in chat. Buildweeks is a remote MCP server at `/mcp`.

- **Connecting**: the user adds `https://buildweeks.app/mcp` as a connector in Claude. Claude is sent to Buildweeks to sign in with Google as usual, then a consent page asks "Allow access to your plans?" with Allow and Cancel, and says where Allow sends them ("Allowing sends you back to claude.ai", or "an app on this computer"). Claude only ever acts as that user and sees only plans they're a member of.
- **Which apps**: only apps that send the user back to a known address can ask for access: Claude (claude.ai, claude.com), ChatGPT (chatgpt.com), VS Code (vscode.dev), Cursor (its own `cursor://` link) and apps on the user's own computer (loopback, e.g. Claude Code). Any other address is refused before the consent page, so a stranger can't register an app called "Claude" that sends access to a site of their own. The list is in `lib/oauth-redirects.ts`.
- **Tools**: `list_plans` lists the user's plans with their ids, dates, length, total distance (what was run on done runs, the plan for the rest) and whether each is current, upcoming or past. `get_plan` returns one plan as text: its prior weeks and the thresholds, then each week's stats (the same as the week summary, ran vs planned included) and each day's activities with their ids, status, what was run when it differs from the plan, notes, and long-run flags. Optional `from` and `to` dates limit which weeks are shown; the stats still use the whole plan. `add_activity`, `update_activity` (type, planned distance, name, status, notes, and the distance actually run), `move_activity` and `delete_activity` change one activity and return the changed weeks with their new stats. Edits follow the same rules as the app: the plan's size limits, membership and roles (viewers can't edit). Each is applied to the latest plan and kept in the plan's history; one is refused if someone changed the same activity since the plan was loaded. They're saved straight away, outside the browser's undo history, so a tab open on the plan picks them up when you come back to it (or, with unsaved edits, gets the conflict banner). Planned: `generate_week`.
- **Disconnecting**: the account page lists connected apps (the name each app gave itself, and when it was connected), each with Disconnect. Disconnecting takes effect immediately: the app's next call is refused and it has to ask for access again.
- Out of scope for now: creating or deleting plans and changing plan settings from Claude.

## Members and roles

Each plan has members, each with a role. The runner owns the plan; sharing it with a coach (an editor) or a friend (a viewer) is planned (PLAN.md, steps 9d–9e), so for now members other than the owner are added in the database.

| Role   | Can |
| ------ | --- |
| Owner  | Everything: edit, change plan settings, share, delete the plan |
| Editor | Edit activities, log, blocks, prior weeks, generate weeks, and change plan settings; not share or delete |
| Viewer | See the plan, its stats and notes; nothing else |

- The rules are in `lib/roles.ts`, and the server checks them on every save, delete and Claude edit.
- A viewer's plan says **View only** in place of the save state, and has no Undo, Redo, ⋯ menu, status buttons, dragging, day editor, Log…, Edit a day or Generate week…. Choosing a day opens its week instead, and so does `?day=` in the address. Done and missed still show.
- Someone whose role changes to viewer while the plan is open gets "You can no longer change this plan, so your latest changes weren't saved." with Reload, not Retry.
- Plan settings has Delete plan only for the owner.
- Claude refuses a viewer's edits: "Not saved: the user can view this plan but not edit it."

## Data persistence

Postgres (Neon in production) via Drizzle. The data model above (a plan containing a flat list of activities) is the logical model; the tables are in `lib/db/schema.ts`. Activities keep their order in the plan (`position`), so runs on the same day load in the order they were saved.

## Future features (out of scope, but inform design)

These are not part of v1 but the data model and state management should not preclude them:

- Moving a workout from one day to another (drag-and-drop or cut/paste)
- Bulk updates (e.g. "increase all weeks by 10%")
- Copy/paste of workouts or entire weeks
- Undo within an edit session
- Broader undo for plan-level changes (state history)

## Blocks

Weeks are grouped into blocks (mesocycles), separated by a thin rule labelled with the block's number, length and distance, e.g. "Block 3 · 4 weeks · 92 km". Block 1 is labelled at the top once there's a second block. Blocks can be any length.

- A plan stores `blockStarts`: the ISO Mondays where a new block begins. The first week of the plan never has a bar.
- Bars are edited in an **Edit blocks** mode, toggled from the plan's menu. Outside the mode, bars are plain separators with no controls.
- In the mode, the user can add a bar in any gap between weeks (the gap's button shows on hover or focus with a mouse, and always on phones), remove a bar from its label, or drag the label to another week. A bar can't be dropped on the first week or on a week that already has one.
- Block edits share the undo history and save state with other plan edits.

Blocks are cosmetic: they don't affect any calculations, and there is no block-level data beyond where each block starts.
