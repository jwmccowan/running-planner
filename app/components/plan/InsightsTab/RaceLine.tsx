import { formatNumber } from "@/lib/format";
import { ChartText } from "../WeekChart";

export type RaceLineProps = {
  y: number;
  // Where the chart's plot ends, and its whole width for the label
  right: number;
  width: number;
  distance: number;
};

// A dashed line at the race's distance, labelled at the end, so the long runs can be seen building towards it
const RaceLine = ({ y, right, width, distance }: RaceLineProps) => (
  <>
    <line x1={0} x2={right + 4} y1={y} y2={y} className="stroke-race" strokeDasharray="4 3" opacity={0.8} />
    <ChartText x={width - 2} y={y + 4} anchor="end" weight={600} className="fill-ink">
      {formatNumber(distance)}
    </ChartText>
    <ChartText x={width - 2} y={y + 17} anchor="end">
      race
    </ChartText>
  </>
);

export default RaceLine;
