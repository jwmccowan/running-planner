"use client";

import Link from "next/link";
import { stepWords } from "@/lib/big-steps";
import { formatDistance } from "@/lib/format";
import { usePlan } from "../plan-context";
import StepMark from "../StepMark";

const SHOWN_STEPS = 3;

// One line per big step above the chart, each linking to the chart in Insights that explains it.
// When there are none, the line isn't there
const BigStepLines = () => {
  const { steps, tabHref } = usePlan();
  if (steps.length === 0) return null;
  return (
    <ul data-big-steps className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {steps.slice(0, SHOWN_STEPS).map((step) => {
        const what =
          step.kind === "week"
            ? formatDistance(step.summary.acuteDistance)
            : `long run ${formatDistance(step.summary.longestRun)}`;
        const chart = step.kind === "week" ? "#against" : "#long-run";
        return (
          <li key={`${step.kind}${step.week}`}>
            <StepMark level={step.level} /> Week {step.week} · {`${what}, ${stepWords(step.level)}`}{" "}
            <Link href={tabHref("insights", step.week - 1, chart)} className="link font-semibold whitespace-nowrap">
              See in Insights
            </Link>
          </li>
        );
      })}
      {steps.length > SHOWN_STEPS && (
        <li className="text-muted">
          and {steps.length - SHOWN_STEPS} more in{" "}
          <Link href={tabHref("insights", null, "#big-steps")} className="link">
            Insights
          </Link>
        </li>
      )}
    </ul>
  );
};

export default BigStepLines;
