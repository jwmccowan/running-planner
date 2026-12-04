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
| `distance`       | number   | Total distance in km                                     |
| `intenseDistance` | number   | Portion of distance that is intense (km). 0 for easy runs |
| `type`           | enum     | `"run"` \| `"gym"` \| `"rest"`                           |
| `status`         | enum     | `"completed"` \| `"missed"`, or unset while planned      |
| `actual`         | object   | `{ distance, intenseDistance }` actually run (km), on done runs only |
| `notes`          | string   | Free text, up to 1000 characters: the session's details or how it went. Unset when empty |

- Only activities with `type: "run"` count toward running volume.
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
- Missed runs and runs of 0 km aren't checked and don't count as earlier runs. A run with no earlier runs (and no prior longest run) isn't checked.
- Over 10% is a **warning** (amber ▲ on the run), over 30% an **alert** (red ▲). Exactly 10% or 30% doesn't count.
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

Every view follows the system's light or dark setting (Day or Night, see DESIGN.md). There's no setting in the app.

### Home

Lists the user's plans (current and upcoming soonest first, then past ones), each with its dates, length and total distance ("No runs yet" with none). While a plan is under way, a **This week** card above the list shows the week's ran vs planned distance, a sparkline of the plan's weekly load, and today's activities, or else the next run this week (gym only when no run is left this week, then the next activity of any kind). At the plan limit, the header says so in words instead of offering New plan.

### Plan view (main view)

A calendar grid, one row per week, columns for Mon–Sun. Each cell shows the day's activities. To the left of each week row, a **week summary panel** shows:

- Date range
- Chronic distance
- Ideal acute range
- Acute distance, with its change on last week and on chronic distance, each labelled (e.g. "+3% on last week", "+25% on 4-week average")
- Percent easy
- Longest run (with its increase on the previous 6 weeks)
- Ran vs planned, e.g. "35 km" ran "of 36 planned", once the week has runs marked done or missed. Planned is every run in the week as planned (missed and done ones included); ran is what was run on done runs

While the plan is under way (today is between its first Monday and last Sunday, by the browser's date), today's day has an ink top edge and a volt "Today" label, and the current week is labelled **This week** in volt, in the week list and on the chart. The plan opens with the current week expanded and scrolled into view, just below the sticky header; in the first week it's only expanded, so the load chart stays in view.

Colour coding (see DESIGN.md: colour is for risk only, neutral → amber → red):
- Acute distance: neutral up to 1.3× chronic distance, **amber** above 1.3× up to 1.4× (above the range), **red** above 1.4×. Above the range, the words say by how much, e.g. "above the range by 2.2 km" or "well above the range by 8 km", so a near-miss reads as one. Below the range (under 0.8×) is neutral with the words "below range": it's usually a down week or a taper, not a risk
- Percent easy: neutral at 70% or more, **amber** below 70%, never red. Below the 80% target it says so in words, e.g. "72% easy · target 80%"
- Longest run: neutral within 10% of the previous 6 weeks, **amber** above 10%, **red** above 30%
- Runs over 10% or 30% get an amber or red ▲ in the calendar, with the numbers on hover

### Load chart

Above the calendar, a chart shows the whole plan with one column per week:

- **Acute distance** as bars, coloured like the week summary (neutral, amber above 1.3× chronic, red above 1.4×; neutral with no history), with the same words as the summary on hover and in the table. The bar is solid for what was run and light for what's still to run, with an outline at the week's planned distance, so a missed run or a short run shows as a gap. The intense share sits on top of the bar in indigo
- **This week**, while the plan is under way, as a volt mark under its column and its week number on a volt tag
- **Ideal acute range** as a shaded band behind the bars
- **Longest run** as a line, with an amber or red ▲ on weeks whose longest run is a warning or alert. Weeks with no runs break the line
- **Block bars** as vertical separators

Hovering a week (or tapping it on a phone) shows its date range, acute distance with its labelled changes on last week and on chronic distance, ran vs planned (once the week has done or missed runs), ideal range and longest run. Clicking a week (or **Show week** after a tap) scrolls to it and expands it. The chart follows edits, undo and redo like the rest of the stats. On a phone each week is at least 28px wide so it can be tapped, and longer plans scroll inside the chart, never the page; while the plan is under way the chart opens scrolled to this week. A visually hidden table gives screen readers the same numbers.

### Editing

Clicking a day cell opens an editor for that day's activities. The user can:

- Change distance, intense distance, name, type
- Write notes: what the session is (e.g. "6 × 800 m at 5k pace") or how it went. They show under the activity in an expanded week (up to two lines) and on a phone's week card (one line), and in full on hover
- For a run marked done, change what was run (distance and intense distance) next to the plan
- Add or remove activities on that day

The status button on each activity cycles planned → done → missed, and is labelled with what it will do (e.g. "Planned: mark done"). On desktop a planned activity's button shows on hover and focus only; done and missed always show, and on phones every button shows. Done logs the run as planned; a run that went differently is edited in the day editor. A done run whose distance differs from the plan shows what was run, then the plan, e.g. "River loop 7 / 8 km"; screen readers and the hover text get "7 km, 8 km planned". A run that wasn't planned is added and marked done the same way.

All stats update live as edits are made.

Edits save themselves about a second after the last one (undo and redo too), so a run of quick edits is one save. The plan header shows **Saving…**, **Saved** or **Not saved** in place of a Save button. Saves go one at a time with the version check:

- Leaving the plan (a link, Back, signing out) or hiding the page (switching apps on a phone) saves straight away; signing out waits for the save. Reloading or closing the tab while a save is pending asks first
- A failed save keeps the edits with a **Retry** banner; the next edit also tries again. Leaving the plan then asks first
- A conflict (the plan was saved elsewhere, e.g. by Claude or another tab) stops saving, with a banner to reload
- Coming back to the plan (the tab is shown or its window focused again) checks for a newer version saved elsewhere. With nothing unsaved and no dialog open, the newer plan replaces the one on screen, with a notice, and undo starts again from it (undoing would otherwise bring back the old plan). Unsaved edits are kept instead, and their save finds the conflict

### Generating a week

An expanded week has **Generate week…**, which fills the week with runs. The user picks the number of runs (1–6, default 4) and a weekly distance, prefilled with the bigger of the last two weeks plus 7.5%, capped at the top of the ideal acute range (chronic distance × 1.3), and blank with no history. Taking the bigger of two weeks means a single down week doesn't pull the next week down; the cap stops a week from growing too far past what the runner is used to. Prior weekly distances count as earlier weeks.

The distance is split by each run's share of the week. There's no adjustment for history: the week summary and long-run check already flag a week or run that grows too fast.

| Runs | Long (Sun) | Workout (Wed; Fri with 4 runs) | Easy |
| ---- | ---------- | ------------- | ---- |
| 1    | 100%       |               | |
| 2    | 55%        |               | 45% (Wed) |
| 3    | 42%        | 25%           | 33% (Fri) |
| 4    | 35%        | 22% (Fri)     | 24% (Tue), 19% (Thu) |
| 5    | 30%        | 18.5%         | 18.5% (Tue), 18.5% (Fri), 14.5% (Sat) |
| 6    | 27%        | 16.5%         | 16.5% (Tue), 12% (Thu), 16.5% (Fri), 11.5% (Sat) |

The shares for 3–5 runs come from hand-made plans; 6 runs is extrapolated.

- **Workout**: about the size of an easy run. Its warm-up and cool-down are 1 km each (workouts under 6 km), 1.5 km (under 11 km) or 2 km; the rest is intense.
- Distances are multiples of 0.5 km and add up exactly to the target (rounded to 0.5 km). Each run gets its share rounded down, and the leftover goes to the runs that lost the most to rounding. Runs of 8 km or more are then rounded down to whole km (so an out-and-back turns at a whole km), and each spare 0.5 km goes to the first of: a 7.5 km run, the shortest run it makes whole, the shortest run under 8 km, the shortest run.
- Generating replaces every activity in the week, gym included. The dialog warns first if there are any. It's one undoable edit, and the runs can be moved or edited like any others.
- A week with activities marked done or missed can't be generated, so what was run isn't lost; the dialog says so.

## Connecting Claude (MCP)

Users can connect Buildweeks to their own Claude (claude.ai, Claude Desktop, Claude Code) and ask about their plans in chat. Buildweeks is a remote MCP server at `/mcp`.

- **Connecting**: the user adds `https://buildweeks.app/mcp` as a connector in Claude. Claude is sent to Buildweeks to sign in with Google as usual, then a consent page asks "Allow access to your plans?" with Allow and Cancel. Claude only ever acts as that user and sees only plans they're a member of.
- **Tools**: `list_plans` lists the user's plans with their ids, dates, length, total distance (what was run on done runs, the plan for the rest) and whether each is current, upcoming or past. `get_plan` returns one plan as text: its prior weeks and the thresholds, then each week's stats (the same as the week summary, ran vs planned included) and each day's activities with their ids, status, what was run when it differs from the plan, notes, and long-run flags. Optional `from` and `to` dates limit which weeks are shown; the stats still use the whole plan. `add_activity`, `update_activity` (type, planned distance, name, status, notes, and the distance actually run), `move_activity` and `delete_activity` change one activity and return the changed weeks with their new stats. Edits follow the same rules as the app: the plan's size limits, the version check, membership and roles (viewers can't edit). They're saved straight away, outside the browser's undo history, so a tab open on the plan picks them up when you come back to it (or, with unsaved edits, gets the conflict banner). Planned: `generate_week`.
- **Disconnecting**: the account page lists connected apps (the name each app gave itself, and when it was connected), each with Disconnect. Disconnecting takes effect immediately: the app's next call is refused and it has to ask for access again.
- Out of scope for now: creating or deleting plans and changing plan settings from Claude.

## Data persistence

Postgres (Neon in production) via Drizzle. The data model above (a plan containing a flat list of activities) is the logical model; the tables are in `lib/db/schema.ts`.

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
