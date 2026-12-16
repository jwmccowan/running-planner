"use client";

import type { WeekSummary } from "@/lib/types";
import { AddBlockGap, BlockBar } from "../../BlockBar";
import { usePlan } from "../plan-context";
import type { BlockDragging } from "./useBlockDragging";

export type BlockAboveProps = {
  index: number;
  summary: WeekSummary;
  drag: BlockDragging;
};

// The block bar (or, in Edit blocks mode, the gap to add one) above a week
const BlockAbove = ({ index, summary, drag }: BlockAboveProps) => {
  const { blocks, editingBlocks, addBlock, removeBlock } = usePlan();
  // Block 1 is only labelled once there's a second block to tell it apart from
  const block = blocks.length > 1 ? blocks.find((b) => b.startDate === summary.startDate) : undefined;
  if (block) {
    return (
      <BlockBar
        block={block}
        editable={editingBlocks}
        onDragStart={() => drag.start(summary.startDate)}
        onDragEnd={drag.end}
        onRemove={index > 0 ? () => removeBlock(summary.startDate) : undefined}
      />
    );
  }
  if (index > 0 && editingBlocks) return <AddBlockGap onAdd={() => addBlock(summary.startDate)} />;
  return null;
};

export default BlockAbove;
