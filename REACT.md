# Buildweeks — React

How React code in Buildweeks should be written. SPEC.md says what the app does, DESIGN.md how it looks and reads; this says how the code is shaped. It's one engineer's outlook as of December 2026: strong opinions, weakly held. Change it when a better argument comes along.

Where the code and this document differ, this document wins: don't copy an existing pattern that contradicts it. New code follows it, and code you touch is brought up to it (see [Applying this guide](#applying-this-guide)).

## Principles

Every rule below comes back to one of these.

1. **Only think about one thing at a time.** Whether it's the app, a folder, a component or a function, being inside it should mean thinking about one thing. The measure of code is the cognitive load of reading it.
2. **Split to hold off entropy.** When a part gets complex, split it, at whatever level it's at. Codebases rot by accretion: one more prop, one more state, one more branch. Splitting early is cheaper than untangling later.
3. **Consistency beats any convention.** One way of doing a thing, everywhere, matters more than which way it is. The conventions here are picked so nobody has to argue about them again.
4. **Components are declarative; put the fire with the other fire.** Imperative code (event listeners, timers, browser APIs) is sometimes needed. It goes behind a declarative API in a named hook, so components only describe what to show. Data trickles down as props; components don't steer each other through setters and effects.
5. **Components render their happy path.** A component does its one thing. Loading and failing are its consumer's concern.
6. **Name things for their role.** If something has a job in the app, call it that. A `LogButton` that logs beats a generic `Button` with a prop for every case.
7. **The URL is state, and user experience.** What should survive a reload, Back or a shared link lives in the address.

## Components

### One job per component

**Why:** a component that does two things makes every reader hold both in their head, and every change risks the other.

Signs a component is doing too much: a prop that switches what it is (edit vs create, compact vs full), lots of props, branches in the JSX on which mode it's in, a long file.

```tsx
// Don't: one form, two behaviours, switched by a prop
<ActivityForm mode={activity ? "edit" : "create"} activity={activity} onSave={...} onCreate={...} />

// Do: two components, sharing the parts that really are the same
<EditActivityForm activity={activity} onSave={handleSave} />
<CreateActivityForm date={date} onCreate={handleCreate} />
```

Repetition between the two is fine. Two similar components that each read top to bottom beat one component that reads like a decision tree.

### The consumer makes the switch

**Why:** a prop that changes layout, design or behaviour moves a decision into the component that belongs to whoever uses it, and the component grows a branch for every consumer.

```tsx
// Don't: the same component is a button or a span depending on whether onClick is passed
export function RunChip({ activity, onClick }: { activity: Activity; onClick?: () => void }) {
  return onClick ? <button onClick={onClick} ...>{content}</button> : <span ...>{content}</span>;
}

// Do: two components; the consumer picks the one it means
<RunChip activity={activity} />
<RunChipButton activity={activity} onClick={handleOpen} />
```

A prop that *configures* the one thing a component does (the activity it shows, a size within one design) is fine. A prop that turns it into a different thing is not.

### Semantic components over generic ones

**Why:** a generic component with variants grows until every caller needs to know its options. A component named for its role says what it is where it's used, and keeps its own logic simple.

```tsx
// Don't
<Button variant="primary" onClick={handleSave}>Save</Button>
<Button variant="danger" onClick={handleDelete}>Delete plan</Button>

// Do
<PrimaryButton onClick={handleSave}>Save</PrimaryButton>
<DangerButton onClick={handleDelete}>Delete plan</DangerButton>
<LogButton activity={activity} />
```

Keep each one small. Logic specific to where it's used stays with the consumer; if the same logic is needed in a few places, pair the component with a hook (`LogButton` with `useLogActivity`).

The same goes for styling: a repeated or long set of classes with a role in the app becomes a component named for that role (see [Styling](#styling)).

### Pass nodes, not strings

**Why:** a string prop that becomes content (`title`, `message`, `actionLabel`) fixes the shape of that content inside the component. A node lets the consumer put a link, a number or an icon in it without a new prop.

```tsx
// Don't
<Banner message="Your changes couldn't be saved." actionLabel="Retry" onAction={retry} tone="alert" />

// Do
<FailedSaveBanner>
  Your changes couldn't be saved. They're still here, so check your connection and try again.
  <FailedSaveBanner.Action onClick={retry}>Retry</FailedSaveBanner.Action>
</FailedSaveBanner>
```

Prefer `children`. Named slots (`header`, `actions`) are fine in ones and twos; past that, use a compound component.

Too many props is a smell whatever their type. It usually means this should be several components, or that the abstraction needs another look. Don't fix it by bundling props into an object.

### Compound components

Two kinds, for two jobs:

- **Organising subcomponents** break a component into parts that are easy to read, without exporting the complexity. They live in the component's folder and aren't exported from it.
- **Exported compound components** are for consumers to arrange: `WeekSheet.Figures`, `WeekSheet.Runs`. They're named under their parent and may share state through a context private to the parent.

```tsx
// Organising: the plan header is several things, each in its own component; only PlanHeader is exported
const PlanHeader = (props: PlanHeaderProps) => (
  <header className="...">
    <PlanTitle name={props.name} />
    <PlanTabs active={props.activeTab} />
    <UndoRedo />
    <PlanMenu />
    <SaveStatus status={props.saveStatus} />
  </header>
);

// Exported: the consumer decides what goes where
<WeekSheet week={week}>
  <WeekSheet.Figures />
  <WeekSheet.BigSteps />
  <WeekSheet.Runs />
</WeekSheet>
```

### Consumer JSX reads like HTML

**Why:** JSX is where a reader sees what's on screen. Logic in it (nested ternaries, inline functions with bodies, `.map` with filters and lookups) buries the structure under brackets and indentation.

Work things out in the body, in named values, then return JSX that reads like a document.

```tsx
// Don't
<span className={`... ${saveStatus === "failed" || saveStatus === "conflict" ? "text-alert" : "text-faint"}`}>
  {saveStatus === "saved" && <Check size={14} aria-hidden />}
  {(saveStatus === "failed" || saveStatus === "conflict") && <TriangleAlert size={14} aria-hidden />}
  {saveStatus === "saved" ? "Saved" : saveStatus === "failed" || saveStatus === "conflict" ? "Not saved" : "Saving…"}
</span>

// Do: the consumer says what it means
<SaveStatus status={saveStatus} />

// …and SaveStatus works it out before its JSX
const SAVE_STATUS = {
  saved: { label: "Saved", icon: Check, failed: false },
  saving: { label: "Saving…", icon: null, failed: false },
  unsaved: { label: "Saving…", icon: null, failed: false },
  failed: { label: "Not saved", icon: TriangleAlert, failed: true },
  conflict: { label: "Not saved", icon: TriangleAlert, failed: true },
} satisfies Record<AutosaveStatus, ...>;
```

Rules of thumb: no nested ternaries in JSX, no IIFEs, and a `&&` or ternary only for showing or hiding a whole element. Wall-of-text JSX with lots of floating `}` and deep indentation means it's time to split.

### Render the happy path

**Why:** a component that also handles loading, empty and failed states is doing three or four things (see [One job per component](#one-job-per-component)).

The consumer handles loading and errors, declaratively, with `<Suspense>` and error boundaries (in Next.js, `loading.tsx` and `error.tsx` are these). A component that knows what its loading state should look like can export it, so the layout doesn't shift while it loads.

```tsx
// Don't
const LoadChart = (props: LoadChartProps) => {
  if (props.loading) return <Spinner />;
  if (props.error) return <p>Couldn't load</p>;
  return <svg>...</svg>;
};

// Do
<ErrorBoundary fallback={<ChartUnavailable />}>
  <Suspense fallback={<LoadChart.Skeleton />}>
    <LoadChart weeks={weeks} />
  </Suspense>
</ErrorBoundary>
```

Empty states that are part of the design ("No runs yet") are content, not loading, and belong to the component.

## Shape, naming and files

### Declaring a component

```tsx
export type WeekCardProps = {
  week: WeekSummary;
  onOpen: () => void;
};

const WeekCard = ({ week, onOpen }: WeekCardProps) => {
  ...
};

export default WeekCard;
```

- `const` with an arrow function, for components and everything else. Not `function`.
- An exported `XProps` type, never inline prop types.
- `export default` for a file's component. Hooks and `lib/` functions are named exports.
- Destructuring props is fine, and the way to give defaults. Use `props.x` instead when the body needs a local of the same name: `const color = levelColor(props.color)`.

### Event props

Components take `onX` (`onSave`, `onOpen`). Consumers name what they pass `handleX`: `onSave={handleSave}`.

### Files and folders

```
app/components/
  plan/
    WeekSheet/
      index.ts            ← export { default } from "./WeekSheet"
      WeekSheet.tsx
      WeekSheetFigures.tsx   ← subcomponent, not exported from index.ts
      weekSheetText.ts       ← its helpers, beside it
      useWeekSheet.ts        ← a hook only it uses
app/hooks/
  useMediaQuery.ts        ← hooks shared across components
app/consent/
  page.tsx
  _components/            ← components only this page uses
```

- One component per file, named for its export: `PlanTab.tsx`. Hooks are `useAutosave.ts`. Other modules are camelCase.
- Each component has a folder: `app/components/<area>/<Component>/<Component>.tsx`, with an `index.ts` that picks what it exports. No barrel file that gathers the whole `components/` directory.
- Utilities a component uses live in its folder, not in its file, so the component file is only the component.
- Components only one page uses live beside the page, in a `_components` folder (Next.js private folders).
- No grab-bag files (`bits.tsx`, `utils.ts`, `helpers.ts`). If a group of things belongs together, it has a name; if it doesn't, each gets its own file. Everything should be easy to jump to with a fuzzy finder.

### Page content components

A route's `page.tsx` loads data and checks access, then renders a `XPageContent` component that takes plain data as props. The content can then be seen and tested (in Storybook, see [Testing](#testing)) without signing in, a database or connecting Claude.

```tsx
// app/consent/page.tsx
const ConsentPage = async (props: PageProps) => {
  const request = await loadConsentRequest(...);
  return <ConsentPageContent appName={request.appName} onAllow={...} />;
};
```

## State

### Compute it during render

**Why:** state that copies other state can drift from it, and the effect that syncs it renders twice.

```tsx
// Don't
const [weekTotal, setWeekTotal] = useState(0);
useEffect(() => setWeekTotal(sumDistances(activities)), [activities]);

// Do
const weekTotal = sumDistances(activities);
```

To reset a component's state when what it shows changes, give it a `key` (`<DayEditor key={date} />`), not an effect.

### Local first

State lives as close to where it's used as it can. Lift it when two siblings need it. Context is for sharing within a compound component, and sparingly for data that really is everywhere (the plan being edited). Don't build a store out of `useReducer` plus context: that's a worse version of a state library. A state library for an app this size would need a strong argument.

### One concept, one shape

**Why:** a concept that changes shape as it passes through (`{ id: "1" }` → `"1"` → `hasId`) has to be decoded at every step, and each step is a place for it to go wrong.

Model each concept once, as a type, and pass that.

```tsx
// Don't: which dialog is open, spread over five states that can contradict each other
const [generatingWeek, setGeneratingWeek] = useState<string | null>(null);
const [loggingId, setLoggingId] = useState<string | null>(null);
const [editingPriorWeeks, setEditingPriorWeeks] = useState(false);
const [editingSettings, setEditingSettings] = useState(false);

// Do: one value, which can only be one thing
type OpenDialog =
  | { kind: "generateWeek"; weekStart: string }
  | { kind: "log"; activityId: string }
  | { kind: "priorWeeks" }
  | { kind: "settings" };
const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
```

### Whatever makes the goal clear

`useState`, `useReducer`, a discriminated union of named states (`idle | saving | failed | conflict`): use the one that makes the code's goal plainest. Don't force a pattern where it doesn't fit.

### The URL is state

Put something in the address when it should survive a reload, Back, or a shared link: the open week, the day being edited, the tab. Ephemeral UI (a menu that's open, a hover) stays in state. It's a judgement call; when in doubt, ask whether Back should undo it.

Read the address through small typed hooks (`useSelectedWeek`), not inline parsing in the component that needs it.

## Effects and hooks

### `useEffect` needs a convincing argument

**Why:** most effects are state syncing in disguise, which renders twice and drifts. An effect in a component also puts imperative code where only declarative code should be.

Try these first, in order:

1. Compute it during render.
2. Do it in the event handler that caused it.
3. Reset with a `key`.
4. Subscribe with `useSyncExternalStore` (see `useMediaQuery`, `useToday`).
5. A named hook that uses `useEffect`, for talking to something outside React (browser APIs, timers, observers).

An effect lives in a named hook, never loose in a component, so the component reads as what it does: `useDismiss(menuRef, close)`, not twenty lines of listeners.

```tsx
// Don't: in the middle of a component
useEffect(() => {
  if (!menuOpen) return;
  function closeOnOutsideClick(e: PointerEvent) { ... }
  function closeOnEscape(e: KeyboardEvent) { ... }
  document.addEventListener("pointerdown", closeOnOutsideClick);
  document.addEventListener("keydown", closeOnEscape);
  return () => { ... };
}, [menuOpen]);

// Do
useDismiss(menuRef, { enabled: menuOpen, onDismiss: closeMenu });
```

### What a hook is

- **Single-purpose for one component**: lives in that component's folder and serves it.
- **General and direct** (`useMediaQuery`, `useKeyPress`): lives in `app/hooks/`, does one simple thing, is named for it.

A hook returns data, callbacks or refs, never JSX. If it needs to render, it's a component.

### Logic in `lib/`, the body, or a hook

- **`lib/`**: pure functions with no React, unit tested. The training calculations, edits to a plan, formatting.
- **The component body**: working out what to show, in named values before the JSX. Fine, and often clearest.
- **A hook**: state, effects or subscriptions, or the same component logic needed in a few places.

## Data and forms

Server components load data and pass it as plain props; client components interact; server actions write, then revalidate. That's the shape now (`app/plans/[id]/layout.tsx` loads, `PlanShell` edits, `savePlanAction` saves). How far to push work to the server, such as computing heavy, database-driven figures before they reach the client, is open to experiment rather than settled.

A client-side query library (TanStack Query) earns its place only for a live cache: polling, refetching on focus, optimistic updates across many components. Ask before adding one.

### Forms

As simple as possible:

- Uncontrolled inputs, read with `FormData` on submit. React 19's `<form action>` with `useActionState` where it fits.
- Controlled only when the UI must respond as you type (a live "2 km under plan").
- Validation in a zod schema the form owns, which the server action reuses. Front end first, so the back end could move elsewhere without the form changing.

## Performance

The React Compiler memoises components and hooks at build time, so code is written plainly: values computed in the body, handlers inline.

- Don't write `useMemo`, `useCallback` or `memo`. Delete them from code you touch, unless the compiler skips that component or hook (below): there an effect may depend on a value they keep stable, and would re-run on every render without them.
- Code that breaks without them has a bug to fix, not a reason to keep them: memoising is only ever for speed. The usual causes are an effect doing two jobs (one of them in its cleanup) and event handlers listed as an effect's dependencies, which `useEffectEvent` is for. State that lives outside rendering (a queue, a connection) is often a plain object in `lib/` with a thin hook over it, whose methods are stable without memoising.
- Optimise only a problem you've seen: profile first. Charts over many weeks are the likeliest place.
- Follow the Rules of React (no mutating props or state, no reading refs during render, hooks called unconditionally). The compiler skips a component that breaks them, one that turns off a `react-hooks` lint rule, and code it can't handle yet (`try … finally`). A skipped component works as written, just without memoising.

It's on: `reactCompiler: true` in `next.config.ts`, with the `babel-plugin-react-compiler` package. It skips `PlanTab` and `WeekChart` (each turns off `react-hooks/exhaustive-deps`) and `useAutosave` (`try … finally`). Bring them up to the rules when you touch them, before deleting their memo hooks. `useAutosave` is the case above: its effect's cleanup saves, so it depends on `useCallback`.

## Types

- No `any`. `unknown` and narrowing, or a proper type.
- Discriminated unions over optional fields and boolean flags: `{ status: "completed"; actual: Distances } | { status: "planned" }`, not `{ status?: string; actual?: Distances }`.
- Inference is fine; don't annotate what TypeScript already knows. Exported props types are the exception.
- zod at the boundaries (forms, server actions, route handlers, MCP); plain types inside.

## Styling

Tailwind with the role tokens from `app/globals.css` (see DESIGN.md). It's hard to read but easy to understand, and that trade suits a codebase agents maintain.

- A long or repeated set of classes with a job in the app becomes a component named for that job (`HereTag`, `StepMark`), not a shared class string or a variant prop.
- Classes that depend on a value come from a lookup keyed by that value, not nested ternaries in `className`.

```tsx
// Don't
className={`... ${status === "completed" ? "bg-ink border-ink text-paper" : status === "missed" ? "border-dashed border-faint text-muted bg-paper" : "border-faint bg-paper hover:border-ink-soft"}`}

// Do
const STATUS_STYLES = {
  completed: "bg-ink border-ink text-paper",
  missed: "border-dashed border-faint text-muted bg-paper",
  planned: "border-faint bg-paper hover:border-ink-soft",
} satisfies Record<ActivityStatus | "planned", string>;

className={`... ${STATUS_STYLES[status ?? "planned"]}`}
```

## Comments

Comments are evergreen: they explain the code as it stands, to someone who wasn't there when it was written. Follow Stack Overflow's "Best practices for writing code comments" (Spertus, 2021), with these emphases:

- **Don't restate the code.** If a comment is needed to say what code does, rewrite the code.
- **Explain why, where it isn't obvious.** A surprising rule, a browser quirk, a constraint from elsewhere.
- **No history.** Not which conversation, ticket, option or attempt led here. The code exists to run the app correctly.
- **`@see` for spiky code.** A link to an issue or doc is fine alongside the why, not instead of it.
- **Put it where the effect lands.** If code here changes how something there behaves, the comment goes there, where a reader will be surprised.
- **Doc comments on widely used exports**: what it is and anything a caller must know.

```tsx
// Don't
// Fixes #788
// Keeps layout consistent. Went with option 1, not option 2
// Set the header height
setHeaderHeight(header.offsetHeight);

// Do
// Keeps layout steady while the data loads. @see #788
```

## Testing

- **`lib/`**: vitest unit tests for the pure functions.
- **Flows**: Playwright browser tests for what a runner does end to end.
- **Components**: Storybook stories with interaction tests, as the middle layer, and for clicking through a change locally. Every `XPageContent` and every exported component gets stories. **Not set up yet**: ask before adding it, and keep it quick in CI.

No component unit tests with Testing Library: stories with interaction tests do that job.

Before calling a change done, run what CI runs: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test`, and the browser tests for the area you changed (`pnpm test:e2e <file>`).

## Applying this guide

- **New code** follows the guide.
- **Code you touch** is brought up to it, in proportion to the change. Changing a class doesn't mean rewriting the component around it. Adding a prop does mean bringing the component's props and declaration up to the guide while you're there. This overrides "don't refactor what wasn't asked" for the unit you're changing, and only for that unit.
- **Neighbours** that break the guide are flagged, not fixed, in the same change.
- **Large refactors** (`PlanShell`, `InsightsTab`) are their own changes, planned first.

### Review checklist

- Does each component do one thing? Any prop that switches what it is?
- Does the consumer JSX read like HTML: no nested ternaries, logic named above the return?
- Any `useEffect` outside a named hook? Any state that could be computed?
- Is each concept one shape, one type, all the way through?
- Are components named for their role? Do generic components take nodes, not strings?
- Does each component render its happy path, with loading and errors left to its consumer?
- Any `useMemo`, `useCallback`, `memo`, `any`, grab-bag file, or history in a comment?
- Does the file live where the guide says, with its props type exported?
