import type { AcuteLevel } from "@/lib/levels";
import type { WeekState } from "@/lib/week-state";
import { Triangle } from "../WeekChart";

type DotTone = "warning" | "alert" | "normal";

// A big step is amber or red (pale while it's to come); otherwise this week is ink, what's been run grey and
// what's to come pale grey
const DOT_COLOR = {
  alert: { past: "alert", now: "alert", future: "alert-pale" },
  warning: { past: "warning", now: "warning", future: "warning-pale" },
  normal: { past: "done", now: "ink", future: "faint" },
} satisfies Record<DotTone, Record<WeekState, string>>;

export type AgainstWeekProps = {
  x: number;
  // Where 100% of the average is, and where the week is, as run and (when lighter weeks made it bigger) as planned
  averageY: number;
  y: number;
  plannedY: number | null;
  level: AcuteLevel | null;
  state: WeekState;
};

// One week on the Against chart: a stem from 100% to its percentage, a dot (hollow below the range), a ▲ for a big
// step, and a hollow dot where it would have been as planned
const AgainstWeek = ({ x, averageY, y, plannedY, level, state }: AgainstWeekProps) => {
  const bigStep = level === "warning" || level === "alert";
  const tone: DotTone = bigStep ? level : "normal";
  const color = `var(--color-${DOT_COLOR[tone][state]})`;
  return (
    <g>
      {plannedY !== null && (
        <>
          <line x1={x} x2={x} y1={plannedY} y2={y} className="stroke-faint" strokeDasharray="2 2" />
          <circle cx={x} cy={plannedY} r={3} className="fill-paper stroke-faint" strokeWidth={1.4} />
        </>
      )}
      <line x1={x} x2={x} y1={averageY} y2={y} strokeWidth={2} style={{ stroke: color }} />
      {level === "below" ? (
        <circle cx={x} cy={y} r={3.5} className="fill-paper" strokeWidth={1.6} style={{ stroke: color }} />
      ) : (
        <circle cx={x} cy={y} r={3.5} style={{ fill: color }} />
      )}
      {bigStep && <Triangle x={x} y={y - 6} className={level === "alert" ? "fill-alert" : "fill-warning"} />}
    </g>
  );
};

export default AgainstWeek;
