import { stepWords } from "@/lib/big-steps";
import { formatDistance, formatWeekRange } from "@/lib/format";
import type { WeekSummary } from "@/lib/types";
import HereTag from "../HereTag";
import StepMark from "../StepMark";
import WeekTotal from "../WeekTotal";
import { weekTotalText } from "./weekTotalText";

export type RowSummaryProps = {
  summary: WeekSummary;
  current: boolean;
};

// A week's summary on its row: this week's tag, dates, total, and a ▲ for a long run that's a big step
const RowSummary = ({ summary, current }: RowSummaryProps) => {
  const long = summary.longestRunCheck?.level;
  return (
    <div className="px-3 py-2 text-[13px] leading-snug min-w-0">
      {current && <HereTag className="mb-0.5">This week</HereTag>}
      <div className="font-semibold text-ink whitespace-nowrap">{formatWeekRange(summary.startDate, summary.endDate)}</div>
      <div className="text-ink-soft">
        <WeekTotal summary={summary}>{weekTotalText(summary, current)}</WeekTotal>
        {(long === "warning" || long === "alert") && (
          <>
            {" "}
            <StepMark level={long} label={`Long run ${formatDistance(summary.longestRun)}, ${stepWords(long)}`} />
          </>
        )}
      </div>
    </div>
  );
};

export default RowSummary;
