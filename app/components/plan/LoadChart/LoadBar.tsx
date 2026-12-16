import { formatNumber } from "@/lib/format";
import type { AcuteLevel } from "@/lib/levels";
import type { WeekState } from "@/lib/week-state";
import { ChartText, Triangle } from "../WeekChart";

type BarTone = "warning" | "alert" | "normal";

// This week is volt; a big step amber or red (pale while it's to come); otherwise run is grey, to come pale
const BAR_FILL = {
  alert: { past: "fill-alert", now: "fill-volt", future: "fill-alert-pale" },
  warning: { past: "fill-warning", now: "fill-volt", future: "fill-warning-pale" },
  normal: { past: "fill-done", now: "fill-volt", future: "fill-future" },
} satisfies Record<BarTone, Record<WeekState, string>>;

export type LoadBarProps = {
  week: number; // 1-based, for data-chart-bar
  level: AcuteLevel | null;
  state: WeekState;
  x: number; // the bar's centre
  width: number;
  y: number; // the top of the bar
  bottom: number;
  // Where the plan's bar would reach, when less was run than planned; drawn light behind
  plannedY: number | null;
  // The bar's distance, when it's labelled; the label stays inside the chart's width
  label: { distance: number; chartWidth: number } | null;
};

// One week's bar on the load chart, with a ▲ on a big step
const LoadBar = ({ week, level, state, x, width, y, bottom, plannedY, label }: LoadBarProps) => {
  const bigStep = level === "warning" || level === "alert";
  const tone: BarTone = bigStep ? level : "normal";
  const rx = Math.min(3, width / 3);
  const left = x - width / 2;
  return (
    <g data-chart-bar={week} data-level={level ?? undefined}>
      {plannedY !== null && (
        <rect data-chart-planned x={left} y={plannedY} width={width} height={bottom - plannedY} rx={rx} className="fill-ghost" />
      )}
      <rect x={left} y={y} width={width} height={Math.max(1, bottom - y)} rx={rx} className={BAR_FILL[tone][state]} />
      {bigStep && (
        <Triangle x={x} y={y - 4} size={Math.min(4, width / 2)} className={level === "alert" ? "fill-alert" : "fill-warning"} />
      )}
      {label && (
        <ChartText
          x={Math.min(Math.max(x, 18), label.chartWidth - 18)}
          y={y - (bigStep ? 12 : 5)}
          weight={600}
          className="fill-ink"
        >
          {formatNumber(label.distance)} km
        </ChartText>
      )}
    </g>
  );
};

export default LoadBar;
