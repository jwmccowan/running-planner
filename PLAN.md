# Implementation Plan

## Steps

| #  | Step                      | Status | Branch / PR |
| -- | ------------------------- | ------ | ----------- |
| 1  | Data model + types        | done   | PR #1       |
| 2  | Calculation functions     | done   | PR #1       |
| 3  | Seed data                 | done   | PR #3       |
| 4  | Read-only plan view       | done   | PR #5       |
| 5  | Editing                   | done   | PR #7       |
| 5a | Activity status           | done   | PR #8       |
| 5b | Undo/redo                 | done   | PR #10      |
| 5c | Multiple plans, prior weeks, drag-to-move | done | PR #11 |
| 5d | Editable block bars       | done   | PR #12      |
| 5e | Plan settings (name, start, length) | done | PR #13 |
| 5f | Home page + New plan      | done   | PR #14, #15 |
| 6a | CI (typecheck, lint, unit tests) | done | PR #16 |
| 6b | Postgres storage (Drizzle) + import of local plans | done | PR #17 |
| 6c | Accounts (Better Auth, Google sign-in) + plan membership | done | PR #18 |
| 6c+ | Plan size limits, CI build + migration drift checks | done | PR #19, #20 |
| 6d | Deploy (Vercel + Neon)    | done | PR #21 |
| 6e | Browser tests (Playwright in CI) | done | PR #23 |
| 5g | Longest run check (+ prior longest run) | done | PR #57, #73 |
| 5h | Load chart for the whole plan | done | PR #62 |
| 5i | Generate a week from a target volume | done | PR #71 |
| 8  | MCP server: connect Claude to your plans | in progress | PR #76, #78 (#75) |
| 5j | Planned vs ran: record what was run on done runs | done | PR #79, #80 |
| 5k | Today: mark today and the current week, open at it (#60) | done | PR #81 |
| 5l | Notes on activities       | done   | PR #82      |
| 5m | Autosave (#69)            | done   | PR #82      |
| 5n | Reload a plan changed elsewhere when you come back to it | done | PR #83 |
| 7  | Design language: bring the app in line with DESIGN.md | done | PR #95 |
| 7b | Today, Plan and Insights tabs; the week sheet; run-type colours; big steps and missed runs | done | PR #107 |
| 7a | Dark mode (#103)          | done | PR #108     |
| 7c | Today: log runs with a Log… dialog, with the km and notes (#109) | done | PR #110 |
| 7d | One week panel on every tab, with ‹ › and This week | done | PR #135 |
| 9a | Roles groundwork: permission table, read-only viewers, same-day order, plan cap (#114) | done | PR #123     |
| 9b | Changes with history, part 1: edits sent as batches of changes, applied to the latest plan (#127) | in progress | PR #147 |
| 9c | Changes with history, part 2: undo by inverse, who changed what, members' changes, live updates (#127) | planned | |
| 9d | Share a plan with a coach: invite links, Share dialog, Shared with you (#61) | planned | |
| 9e | Invites by email | planned | |
| 9f | MCP: roles in Claude's tools | planned | |

## Decisions

- **Persistence**: Postgres via Drizzle. Hosted on Neon (free tier) in production; the Neon–Vercel integration gives each preview deploy its own database branch. Switched from DynamoDB before any storage was built: a real database gives Better Auth stable user IDs and server-side sessions, previews get isolated data without AWS setup, and sharing/cross-plan features are plain SQL
- **Config (12-factor)**: everything environment-specific comes from env vars (`DATABASE_URL`, auth secret and URL, Google client, plan cap), documented in `.env.example`. How Postgres runs locally (Homebrew, Docker, Neon branch) is up to the developer
- **Hosting**: Vercel (Hobby). Staging = previews on each branch's fixed URL (`running-planner-git-<branch>-…vercel.app`); production from `main`. Vercel's preview protection was turned off in Dec 2026 so MCP clients can reach `/mcp` and OAuth discovery on previews; only the app's own sign-in guards preview data (Neon branches of production). To revisit: a fixed staging domain, or protection with path exceptions (paid plan)
- **Accounts**: Better Auth with Google sign-in, stored in Postgres. Open sign-up with a per-user plan cap (`MAX_PLANS_PER_USER`, default 6). Users only see plans they're a member of
- **Tests**: storage tests run on PGlite (in-process Postgres), so `pnpm test` needs no database; browser tests use Better Auth's `testUtils` from a test-only auth config, never a login route
- **Browser test speed**: tests run in parallel (3 workers on CI), including tests in the same file, so each test signs in as its own users and never relies on another test's data or order. `waitForSave` saves straight away (as leaving the page does) instead of waiting out autosave's second; only tests about autosave itself use `waitForAutosave`. MCP tests send each test's requests from a made-up IP (`X-Forwarded-For`), because Better Auth limits the OAuth endpoints per IP (registration to 5 a minute)
- **No screenshot tests**: baselines had to be Linux renders from CI, and accepting them (by download, or by CI committing them) kept hitting tooling and GitHub permission limits. Visual changes are reviewed in each PR's Vercel preview instead; browser tests cover behaviour and layout. The cost is that an unintended visual change on a screen nobody looks at isn't caught automatically
- **Node version**: 22 via mise (required by vitest 4)
- **Gym tracking**: out of scope for v1 — model supports it, UI ignores it. Gym sessions have no distance at all, not 0 (#112): the type has none, and the database checks that only runs have one (`activities_distance_on_runs`, added in two steps: `0007` made the columns nullable while old code still saved 0, `0008` cleared those and added the check)
- **Blocks**: user-defined via `blockStarts` (ISO Mondays), edited in an "Edit blocks" mode; cosmetic only (no effect on calculations)
- **Future features to keep in mind**: move workouts, bulk updates, copy/paste, undo (don't design these out)
- **Design language**: DESIGN.md describes the target look, colour roles and voice, and wins over existing code that disagrees. Colour has one job each, and only big steps are loud. Run types were told apart by weight and a type mark until step 7b, when they got a palette of their own (searched for colour-blind safety and to stay clear of amber, red and volt). Volt is the brand and marks where you are. Built in three rounds of design review (#86–#93, #96–#102, #104). Icons are `lucide-react`. Above the range, the words say by how much; a minimum below which a week isn't flagged (like `longRunMinFlaggedKm`) was left until amber weeks have been seen with their distance
- **Training thresholds are defaults, not advice**: chronic weeks, the 0.8–1.3× acute range, the 80% easy target and the amber/red levels live in `lib/config.ts`, and UI/help text reads them from there. They should become configurable (per plan or per user) later; the help page says they're rules of thumb, not medical or coaching advice
- **Dark mode (Night)**: a second set of values for the same role tokens in `app/globals.css`, keyed on `html[data-theme="night"]`, so components didn't change beyond menus, dialogs and the phone's week sheet moving to `raised` and their backdrop to `scrim`. Auto (the default) follows `prefers-color-scheme`; Appearance in the account menu can force Day or Night. The choice is per device in `localStorage`, not per account: it replaces a device setting, and a plain inline script in the root layout's `<head>` (`lib/theme.ts`) can apply it before the first paint without making pages read cookies (`next/script`'s `beforeInteractive` runs too late to avoid a flash). The script also follows system changes under Auto, choices made in other tabs, and sets the browser bar's colour when a mode is forced. Volt and the run-type colours keep their Day values (checked for contrast on the dark page and for colour-blind separation); only their tints change. The head declares `color-scheme: light dark` and a theme colour per mode, so the first paint, form fields and the phone's browser bar are already dark. The first attempt (#106) predated the tabs and run-type colours and was closed
- **Week generation**: fixed rules in `lib/generate-week.ts`, not an LLM. The rules are simple enough to code, the output is predictable and always adds up, and there's no API cost or key. One week at a time; whole-plan generation can be built on top. An LLM could later turn a free-text request into the generator's inputs
- **MCP auth**: Buildweeks is the OAuth authorization server for its own `/mcp`, using Better Auth's `mcp` plugin (with `jwt` and `cimd`) rather than hand-written endpoints. Clients identify themselves with a client ID metadata document, or dynamic registration as a fallback (Claude Code uses it; see #77). Users sign in with Google as usual and allow access on `/consent`. Access tokens are JWTs for the `/mcp` resource; the route verifies them with an explicit issuer and audience (`mcpIssuer`, `mcpResource` in `lib/auth.ts`) because previews resolve their base URL per request. Registration stays open (Claude Code needs it), so the limit is where an app can send someone back: `validateRedirectUri` in `lib/auth.ts` allows only the addresses in `lib/oauth-redirects.ts` (known apps' sites over https, loopback, and Cursor's own link), on every authorization request, so it covers apps registered before it too. It's a list of hosts, not of apps: an attacker using their own Claude or ChatGPT account as the app isn't stopped by it, so the consent page says where Allow sends you and to allow only apps you started connecting yourself. Apps that register but are never allowed stay in `oauth_client`; a cleanup (a daily cron with its own secret) was built and dropped as more than they're worth, since they can't send access anywhere new, and #77 (bounding registration) was closed as not planned: cleaning up on registration doesn't stop a burst, and real rate limits need shared storage (Better Auth's are in memory per instance). A one-off delete of apps nobody allowed is the fix if the table ever matters. Every route sends `frame-ancestors 'none'` and `X-Frame-Options: DENY` (`next.config.ts`) so the consent page can't be framed
- **MCP server**: version 2 of the MCP TypeScript SDK (`@modelcontextprotocol/server`), stateless (a new server per request), 2025-era clients still served. Tools call the same `lib/` code as the UI and return compact text for Claude to read, not raw JSON
- **Tabs**: a plan's state (undo history, autosave, dialogs) lives in `app/plans/[id]/layout.tsx` (`PlanShell`), so switching between Today, Plan and Insights keeps unsaved edits and undo. The week sheet and day editor are in the address (`?week=`, `?day=`), set with `history.pushState`/`replaceState`, which Next.js follows without a server round trip. The save action revalidates the plan's layout, so every tab's cached render is refreshed. On a laptop the week panel is in the shell too, beside every tab, so it stays in place and on the same week as you switch tabs: the week in the address, else this week, else week 1 (`shownWeek`). Today's panel was once the main column, with the log list as a left sidebar, and Insights waited for a week to be picked; both made the panel change as you switched tabs
- **Activity status**: `status?: "completed" | "missed"` on Activity (undefined = pending). Missed activities excluded from all load calculations.
- **Today**: the browser's date (`useToday`), as on the home page; the server renders without it, so the marker and opening at the current week appear once the page hydrates. Browser tests pin the browser's date to 2026-11-30 by default (the `today` fixture option), so seeded plans aren't under way and tests don't change behaviour as real dates pass; tests that need the real date opt out with `test.use({ today: null })`
- **Notes**: one free-text `notes` field per activity (up to 1000 characters) for both the session's details and how it went, rather than separate description and notes fields: a run's notes usually start as the plan and get added to after. Claude reads them in `get_plan` and sets them with `add_activity`/`update_activity`, whose description asks it to add to the user's notes rather than overwrite them
- **Autosave**: the plan saves itself a second after the last edit (`useAutosave`), still as a whole plan with the version check, one save at a time. Leaving the page or hiding it saves straight away. The save action revalidates the plan's path, because the client cache reuses a page's last render on Back, which would otherwise show the plan from before the save at its old version. Per-change saves (#69) can wait for sharing, when whole-plan saves would conflict between editors. Coming back to the tab (`visibilitychange`, window `focus`) loads a newer version if there's nothing unsaved and no dialog open (`loadPlanIfNewer` checks the version first, so it's one small query when nothing changed), and resets undo, which would otherwise restore the old plan over the new one
- **Whole-plan saves, until sharing**: a save sends the whole plan, and the store replaces its activities in one transaction (delete, then insert) after the version check. Simple, and enough with one editor: a clash between two tabs, or with Claude, is rare and gets the conflict banner. The cost is that same-day order isn't stored (rows come back in whatever order Postgres returns them), which nobody has noticed. Considered in Dec 2026 and not built: sending what changed since the last save and merging it on the server (three-way, per activity), which adds merge rules and new kinds of conflict without making the edits anything you could keep. Before sharing (9d), edits are sent as changes and kept as history (steps 9b and 9c, #127; see "Changes with history"), which replaces whole-plan saves. Same-day order is stored since 9a (`position`, the activity's index in the plan, renumbered on every save)
- **Sharing (Dec 2026)**: built for a coach first; view only is a nice extra that comes with the roles. The runner owns the plan and the coach is an editor, so the plan stays with the runner when the coaching ends; a coach who builds a plan hands ownership over. Editors can do everything but share, change roles and delete the plan (plan settings included: changing dates warns before deleting activities, and can be undone). Viewers see everything, notes included, and the Share dialog says so. Shared plans don't count toward the plan cap, so a coach can follow several runners; Home lists them under "Shared with you" with the runner's name, and they open at Plan rather than Today. Because a coach and runner both editing is the normal case, not a rare clash, edits become changes with history before sharing ships (#127): both people's edits are kept unless they touch the same thing, and the plan's history says who made each one, so the runner can see "Sam moved your long run to Saturday". Notes stay one field, and the later save wins if both edit the same note; separate coach and runner notes, or comments, wait until people find their notes overwritten
- **Invites**: one `plan_invites` row per invite (token, role, invited by, expiry), whether it's shown as a link or sent by email. Links first (single use, 7 days), since people often don't know which Google account their coach signs in with; email adds an address to the same row and sends the same link (a provider such as Resend, an env var, DNS for the domain, a line on the privacy page). A link works for whoever opens it first, with any Google account; the owner sees who accepted and can remove them
- **Deleting an account with shared plans**: not decided. #114's bug (signing out before deleting) was fixed in 9a; deleting an account removes the user from each shared plan they're in, and each plan's history records it. What happens to a plan whose owner leaves (delete it, block deletion, or pass it to a member) is decided when sharing is built
- **Roles (step 9a)**: `lib/roles.ts` is the one table of who can do what; the store, actions and Claude's tools check it, and the UI reads it only to hide controls. A member who can't do something gets `PlanForbiddenError` (the action answers `forbidden`; autosave stops with a message and Reload), and a non-member still gets "not found", so a plan's existence isn't revealed. A viewer's `PlanShell` drops every change before it reaches undo, so a viewer never has anything to save. The plan cap is counted with the user's row locked (`select … for update`), so two creates at once can't both get under it; the PGlite test can't show the race, since PGlite runs one transaction at a time
- **Changes with history (Dec 2026, #127)**: an edit is sent as a change that says what it replaced, not as the whole plan, and the server applies it to the latest plan. The tables stay the truth; each batch applied is also written to `plan_changes` as history. A coach and runner editing one plan is the normal case, so both people's edits are kept unless they touch the same thing.
  - **One plan, with its members, behind one lock.** Its rules are checked together in one transaction: `planProblems`, exactly one owner, and the author's role (so a permission check can't race a role change). Activities aren't locked on their own, because the plan's rules span them (a day's limit, the plan's dates, settings that move or remove them). Outside it: users (Better Auth; history stores user ids, never emails), invite tokens (`plan_invites`) and the plan cap.
  - **The plan cap is a quota, not one of the plan's rules.** Breaking it briefly makes nothing wrong (every plan is still valid), so it's checked at the edge, with the user's row locked, where it could be broken: creating a plan, and handing one over. The test for what goes behind the plan's lock: does breaking it, even briefly, make the data wrong? Locking the user instead would put all of a user's plans behind one lock.
  - **Few, small changes**: add, update, move and remove an activity; change the plan (settings, blocks, prior weeks); add a member, change a role, remove a member. Each carries the resolved values it sets (`after`, only the changed fields) and what they replaced (`before`), so a change that no longer fits is caught, and undo is the inverse.
  - **One action is one batch**, applied all or nothing, with a label for history. Generate week is a batch of removals and additions ("Generated week 5"), and says which activities it expects in the week, so one added there since is rejected rather than left beside the generated runs. The day editor sends what changed, not "the day is now this list", which would wipe someone else's change to the same day.
  - **Applying**: lock the plan's row, load the changes since the batch's base `version` (sent back), check the author's role and that each change's `before` still matches, check the plan's rules at the end of the batch, update the tables and write the history. A batch that no longer fits is rejected with the reason, and so are the sender's later batches that build on it. A batch's id is unique within its plan, so a save that's retried after a lost reply returns the first result instead of applying twice.
  - **Notes: the later save wins.** A note's `before` isn't checked, so two people editing one note don't get a rejection; revisit if people find their notes overwritten.
  - **In the browser**: what the server confirmed, plus your pending batches on top. Others' changes are applied under yours rather than replacing the plan, so undo survives. That state, the queue of batches to send and their results are a plain object in `lib/` with unit tests, not React state in refs, and a thin hook in `PlanShell` creates it once, reads its status with `useSyncExternalStore` and sends on the page's events with `useEffectEvent`. It replaces `useAutosave` rather than adapting it: `useAutosave` keeps its queue in refs and relies on `useCallback` to save at the right time (REACT.md, Performance).
  - **Not event sourcing** (#125): making the log the truth, with the tables rebuilt from it, means every change's shape must replay forever, while the plan's model still changes every few PRs (`actual`, notes, `position`, gym with no distance). The history gives the same day to day. Worth another look if something needs the plan as it was on a past date; the history's `before` values get there
  - **Not**: a collaborative-editing library (e.g. Yjs): it merges edits but can't check the plan's rules
- **Planned vs ran**: a done run keeps the plan in `distance`/`intenseDistance` and what was run in `actual` (columns `actual_distance`, `actual_intense_distance`), set to the plan when it's marked done. Stats count `actual` for done runs. `syncActual` keeps `actual` on done runs only; the store applies it on every save, so a plan file or an older tab sending a done run without `actual` means "run to plan", and a database check enforces it. Generating is turned off for weeks with done or missed activities rather than replacing them

## Next steps: sharing with a coach (steps 9a–9f, #114, #61)

Goal: a coach can shape a runner's plan while the runner logs it, without either of them losing edits; a friend can follow along.

- [x] **9a Roles** (#114): `lib/roles.ts` with the owner/editor/viewer table; `loadPlan` returns the plan and your role (`{ plan, role }`), kept apart because the role is yours, not the plan's, and the plan is what gets saved back; `PlanForbiddenError` (a viewer's save is "forbidden", not "not found", in the app and in Claude's tools); read-only plan for viewers (no edit controls, no autosave); a `position` column for same-day order, backfilled; the plan cap counted under a lock, `MAX_PLANS_PER_USER` validated in `lib/env.ts`; account deletion deletes before signing out
- [ ] **9b–9c Changes with history** (#127): see the next section
- [ ] **9d Sharing** (#61): membership changes are recorded in the plan's history (from 9c); Share dialog (owner): make an invite link as editor or viewer, see who has access, change a role, remove someone, make someone owner; a member can leave; Home's "Shared with you"; privacy page, help and SPEC; storage and browser tests (a coach edits a runner's plan, a viewer's forced save is refused, the owner removes access)
- [ ] **9e Email invites**: send the invite link to an address, on the same `plan_invites` row
- [ ] **9f MCP**: `list_plans` says whose plan each is and your role; a viewer's edit gets a clear refusal

## Next steps: changes with history (steps 9b–9c, #127)

Goal: a coach and a runner can edit one plan at once and both keep their edits; the plan says who changed what, and undo works across them. See the decision "Changes with history".

### 9b Changes

- [x] Groundwork in the browser: every edit is one action (`lib/plan-actions.ts`) through `usePlanEditing`, the one place the plan changes. Actions say what was asked for, not the plan that results: the day editor sends what was added, changed and removed, and Plan settings what was chosen. Each action becomes a batch
- [x] `plan_changes (plan_id, version, batch_id, label, changes, user_id, created_at)`, unique on `(plan_id, batch_id)`; `user_id` stays when an account is deleted, so the history isn't lost or blocking
- [x] `lib/plan-changes.ts`, shared by browser and server: the change types, applying a change, whether it still fits (`before` matches, then the plan's rules at the end of a batch), and `diffPlans`, the changes between two plans. Its inverse and description wait for 9c
- [x] `applyChanges` in `lib/plan-store.ts` (lock, changes since the base `version`, role and fit checks, the tables updated row by row, history written)
- [ ] Its server action, replacing `savePlan`
- [x] Claude's edit tools first: each is already one edit, so each becomes one batch through `applyChanges`
- [ ] `PlanShell`: confirmed plan plus pending batches; sending a second after the last edit or on leaving; a notice for each rejected batch saying why; others' changes applied under yours when you come back to the tab
- [ ] Every edit as a batch: status, logging, moves, blocks, prior weeks, settings, Generate week (removals and additions, with the activities it expects), and the day editor's per-change save
- [x] Decided: an added or moved activity goes last on its day (no reordering within a day, so no fractional positions); block bars are the whole list in one change to the plan, since two people editing bars at once is rare and a clash is rejected, not lost
- [ ] Generate week says which activities it expects in the week, so one added since is rejected
- [ ] Store tests; browser tests for two tabs editing one plan

### 9c History and undo

- [ ] Undo and redo send the inverse of your own batches; refused with the reason when someone has changed the same thing since. Undoing a batch that hasn't been sent drops it
- [ ] Who changed what: in notices ("Sam moved Sun's long run to Sat") and a history view
- [ ] Members' changes: add, change a role, remove, applied to `plan_members` and kept in the history; handing ownership over (two role changes in one batch, the new owner's plan cap checked)
- [ ] Live updates while a tab is open (polling is enough at this scale)
- [ ] Decide: does handing a plan over count against the new owner's cap; the privacy page on history keeping old notes

## Next steps: planned vs ran (step 5j)

Goal: keep what was planned and what was run, and let the stats follow what was run.

- [x] `actual` on done runs (migration `0005_planned_vs_actual`, backfilled as run to plan), counted by all stats
- [x] Chips show what was run, and the plan when it differs; the day editor has Planned/Ran fields for done runs
- [x] MCP: `get_plan` shows what was run; `update_activity` takes `actualDistance`/`actualIntenseDistance`
- [x] Generate week is turned off for weeks with done or missed activities
- [x] Week summary: "Ran: 35 of 36 planned" once a week has done or missed runs
- [x] Load chart: what was run solid, still to run light, the plan as an outline; ran vs planned on hover and in the table

## Next steps: MCP server (step 8, #75)

Goal: ask Claude about your plans ("how's my load this week?", "generate next week with 4 runs at 45 km") from claude.ai, Claude Desktop or Claude Code, using the user's own Claude.

- [x] `/mcp` with `list_plans` (SDK v2, stateless)
- [x] OAuth: `mcp`/`jwt`/`cimd` plugins, migration `0004_mcp_oauth`, `.well-known` routes, `/consent` page, token check on `/mcp` (works on previews too)
- [x] Browser tests for the whole connect flow (`e2e/mcp.e2e.ts`)
- [x] **Connected apps on `/account`**: lists the apps you've allowed, with Disconnect (deletes the consent and the app's tokens). `/mcp` also checks the consent on every call, because access tokens are self-contained JWTs that would otherwise work until they expire
- [x] **Help and privacy pages**: help explains how to connect from claude.ai, Claude Desktop and Claude Code (collapsed sections, with this deployment's `/mcp` URL); privacy says what a connected app can read and change, and how to disconnect it
- [x] `get_plan`: each week's stats and activities as text (`lib/mcp/plan-text.ts`), optionally limited to a date range
- [ ] Tune tool descriptions and output with real Claude
- [x] Activity edit tools: `add_activity`, `update_activity`, `move_activity`, `delete_activity` (`lib/mcp/edit-tools.ts`), checked with `planProblems` and saved through `savePlan`; `get_plan` shows activity ids for them
- [ ] `generate_week`, through the same edit path
- [x] Limit where apps can be sent access (#113): a list of known apps' addresses, checked on every authorization; anti-framing headers
- [x] ~~Limit unauthenticated client registration (#77)~~: not planned. Unused apps are harmless rows since #113 (see MCP auth)

## Next steps: persistence, accounts, deploy (#6)

Goal: cheap to run (~$0 at personal scale) and able to grow into sharing.

### Schema

```
user, session, account, verification   ← generated by Better Auth (6c)
plans          id, name, start_date, week_count, prior_weekly_distances,
               block_starts, version, created_at, updated_at
plan_members   plan_id, user_id, role ('owner' | 'editor' | 'viewer')   (6c)
activities     id, plan_id, date, type, run_type, name, distance,
               intense_distance, status
```

- Saving stays "save the whole plan": one transaction that updates the plan only if `version` still matches (otherwise a conflict error, so a stale tab can't overwrite newer edits), then replaces its activities.
- Home lists plans you're a member of; loading or saving checks membership (6c). Sharing later = adding a `plan_members` row.
- Existing plans keep their IDs on import; new plans get UUIDs.

### Steps

- **6a CI**: GitHub Actions on every PR and push to main: typecheck, lint, vitest.
- **6b Postgres storage**: Drizzle schema + migrations, `lib/plan-store.ts` rewritten on Postgres with the version check, storage tests on PGlite, and `scripts/import-plans` to load `data/plans/*.json`. Same single-user behaviour as today.
- **6c Accounts**: Better Auth (Drizzle adapter) with Google sign-in, sign-in page, `plan_members` with ownership checks in every page and server action, plan cap. Import/claim assigns existing plans to your user by email. Ownership is a `plan_members` row with `role: "owner"`; users and sessions are Better Auth's tables. `pnpm db:claim <email> [ids]` gives unowned (imported) plans to a user who has signed in once. Pages and server actions check membership server-side. `proxy.ts` only redirects visitors with no session cookie to sign-in before a page renders (so the redirect doesn't flash a blank page); it's an optimistic check, never the security boundary.
- **6d Deploy**: Vercel project + Neon integration (prod database, branch per preview), production Google client, Better Auth `oAuthProxy` so sign-in works on preview URLs, staging domain.
- **6e Browser tests**: Playwright against a production build, logging in via `testUtils`; smoke tests against staging after deploy.

Packages: `drizzle-orm`, `drizzle-kit`, `pg`, `@electric-sql/pglite`, `better-auth` (6c), `@playwright/test` (6e).
