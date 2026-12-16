import { acuteLevel, acuteLevelWords } from "@/lib/levels";
import { formatDistance } from "@/lib/format";
import type { WeekSummary } from "@/lib/types";
import StepMark from "../StepMark";

export type WeekTotalProps = {
  summary: WeekSummary;
  children?: React.ReactNode; // in place of the week's distance
};

// A week's total where space is tight: a ▲ when it's a big step, and the level in words for hover and screen readers
const WeekTotal = ({ summary, children }: WeekTotalProps) => {
  const level = acuteLevel(summary);
  const words = level === "ok" ? null : acuteLevelWords(summary);
  return (
    <span data-acute-level={level ?? undefined} title={words ?? undefined} className="whitespace-nowrap">
      {(level === "warning" || level === "alert") && (
        <>
          <StepMark level={level} />{" "}
        </>
      )}
      {children ?? formatDistance(summary.acuteDistance)}
      {words && <span className="sr-only">, {words}</span>}
    </span>
  );
};

export default WeekTotal;
