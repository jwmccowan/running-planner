# UI uplift: decisions to review

Calls made while building #86–#93 without checking in. Go through these before merging, then fold anything lasting into DESIGN.md, SPEC.md or PLAN.md and delete this file.

## #86 Colour roles

- **Tokens**: role colours are Tailwind theme colours in `app/globals.css` (`ink`, `intense`, `intense-soft`, `intense-ink`, `here`, `here-soft`, `warning`, `warning-soft`, `alert`, `alert-soft`), so components write `text-warning`, `bg-intense-soft`. Neutral structure stays on Tailwind's zinc scale rather than getting its own tokens. Links keep `text-blue-600` for now; only today/this week moved to `here`.
- **Warning amber** is amber-700 (`#b45309`), not amber-600, so amber text passes contrast on white.
- **Errors and destructive actions** (failed saves, delete buttons, form errors) stay red: they're risk, which is red's job.
- **Chronic distance of 0** (prior weeks of 0 km) with any running this week is an alert; 0 after 0 is neutral.
- **Words for levels**: "below range", "near the top of the range" (amber), "well above the range" (red). In-range weeks say nothing.
- **Compact rows and phone card headers** have no room for words, so amber/red totals get a ▲ before the number, and every level is in the hover text and screen-reader text. "Below range" shows in words only in the expanded week and the chart's hover.
- **Percent easy** shows "· target 80%" after the number when below the target, and is amber below 70%.
- **Chart**: bars are grey (zinc-500) unless amber/red; the ideal range band is light grey; the longest-run line and dots are ink instead of blue. The legend gains an entry for amber/red weeks. The screen-reader table gains a "Load" column with the level in words.
- **Chips**: easy and long runs are light grey with ink text, long runs semibold; workouts and races are indigo (by run type, not by whether they have intense distance); gym has a dashed outline and no fill; missed runs are faded with a strike-through. Done runs no longer get a darker shade (the status mark shows it; see #87).
- **Home plan badges**: "Now" uses the `here` blue; upcoming and past are grey.
- **MCP `get_plan`** uses the same levels and words: "(+0% on 4-week average): in range", "below range", "near the top of the range (warning)", and "(warning)" after a percent easy under 70%. The thresholds line lists the new levels.
