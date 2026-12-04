import type { WeekSummary } from "./types";

// A plan's blocks for labelling: each starts at the plan's first week or a block bar, and runs to the next
export type BlockInfo = {
  startDate: string;
  number: number; // 1-based
  weekCount: number;
  distance: number; // km, counted as the week totals are
};

export function blockInfos(summaries: WeekSummary[], blockStarts: string[]): BlockInfo[] {
  const blocks: BlockInfo[] = [];
  summaries.forEach((week, i) => {
    if (i === 0 || blockStarts.includes(week.startDate)) {
      blocks.push({ startDate: week.startDate, number: blocks.length + 1, weekCount: 0, distance: 0 });
    }
    const block = blocks[blocks.length - 1];
    block.weekCount += 1;
    block.distance += week.acuteDistance;
  });
  return blocks;
}
