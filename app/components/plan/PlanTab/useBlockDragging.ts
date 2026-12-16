"use client";

import { useState } from "react";
import { canPlaceBlock } from "@/lib/plan-edits";
import { BLOCK_MIME } from "../../BlockBar";
import { usePlan } from "../plan-context";

export type BlockDragging = ReturnType<typeof useBlockDragging>;

// Dragging a block bar's label to another week: which week it would land on, and the props that make a week a
// place to drop it
export const useBlockDragging = () => {
  const { edits, moveBlock } = usePlan();
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const canDrop = (weekStart: string) => dragging !== null && canPlaceBlock(edits, weekStart);
  const end = () => {
    setDragging(null);
    setTarget(null);
  };
  return {
    target,
    start: setDragging,
    end,
    dropProps: (weekStart: string) => ({
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(BLOCK_MIME) || !canDrop(weekStart)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setTarget(weekStart);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setTarget(null);
      },
      onDrop: (e: React.DragEvent) => {
        if (!dragging || !canDrop(weekStart)) return;
        e.preventDefault();
        moveBlock(dragging, weekStart);
        end();
      },
    }),
  };
};
