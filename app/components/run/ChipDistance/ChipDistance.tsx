import { countedDistances, ranDifferently } from "@/lib/actuals";
import { distanceLabel } from "@/lib/activity-labels";
import { formatDistance, formatNumber } from "@/lib/format";
import type { Run } from "@/lib/types";

export type ChipDistanceProps = {
  run: Run;
};

// The distance counted, then the plan when a done run differs from it: "7 / 8 km".
// Screen readers hear "7 km, 8 km planned" instead
const ChipDistance = ({ run }: ChipDistanceProps) => {
  const counted = countedDistances(run).distance;
  if (!ranDifferently(run)) return formatDistance(counted);
  return (
    <>
      <span aria-hidden="true" className="whitespace-nowrap">
        {formatNumber(counted)}
        <span className="opacity-60"> / {formatNumber(run.distance)}</span> km
      </span>
      <span className="sr-only">{distanceLabel(run)}</span>
    </>
  );
};

export default ChipDistance;
