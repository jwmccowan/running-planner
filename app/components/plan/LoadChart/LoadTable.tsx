import { formatPercentOf, percentOfAverage } from "@/lib/big-steps";
import { formatDistance, formatNumber, formatWeekRange } from "@/lib/format";
import { acuteLevelWords } from "@/lib/levels";
import type { WeekSummary } from "@/lib/types";

export type LoadTableProps = { summaries: WeekSummary[] };

// The chart's numbers as a table, for screen readers. The wrapper hides it: a table grows to fit its contents,
// so sr-only on the table itself would widen the page
const LoadTable = ({ summaries }: LoadTableProps) => (
  <div className="sr-only">
    <table>
      <caption>Weekly load</caption>
      <thead>
        <tr>
          <th scope="col">Week</th>
          <th scope="col">Distance</th>
          <th scope="col">Against the last four</th>
          <th scope="col">Range</th>
          <th scope="col">Planned</th>
          <th scope="col">Ran</th>
        </tr>
      </thead>
      <tbody>
        {summaries.map((s, i) => {
          const percent = percentOfAverage(s);
          const against = percent !== null ? `${formatPercentOf(percent)}, ${acuteLevelWords(s)}` : "—";
          const range = s.idealAcuteRange
            ? `${formatNumber(s.idealAcuteRange[0])}–${formatDistance(s.idealAcuteRange[1])}`
            : "—";
          return (
            <tr key={s.startDate}>
              <th scope="row">{`Week ${i + 1} · ${formatWeekRange(s.startDate, s.endDate)}`}</th>
              <td>{formatDistance(s.acuteDistance)}</td>
              <td>{against}</td>
              <td>{range}</td>
              <td>{formatDistance(s.plannedDistance)}</td>
              <td>{s.loggedRuns > 0 ? formatDistance(s.ranDistance) : "—"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default LoadTable;
