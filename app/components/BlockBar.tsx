"use client";

import { GripVertical, X } from "lucide-react";
import type { BlockInfo } from "@/lib/blocks";
import { formatDistance } from "@/lib/format";

export const BLOCK_MIME = "application/x-block-start";

// "Block 3 · 4 weeks · 92 km"
function blockLabel(block: BlockInfo): string {
  return `Block ${block.number} · ${block.weekCount} ${block.weekCount === 1 ? "week" : "weeks"} · ${formatDistance(block.distance)}`;
}

// A thin rule with the block's label. In Edit blocks mode the label can be dragged to another week or removed;
// the first block (the plan's start) has neither
export function BlockBar({
  block,
  editable,
  onDragStart,
  onDragEnd,
  onRemove,
}: {
  block: BlockInfo;
  editable: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onRemove?: () => void;
}) {
  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData(BLOCK_MIME, block.startDate);
    e.dataTransfer.effectAllowed = "move";
    onDragStart?.();
  }

  const movable = editable && onRemove !== undefined;
  return (
    <div data-block={block.startDate} className="flex items-center gap-2 mt-3 mb-1 text-xs text-zinc-500">
      {movable ? (
        <span
          draggable
          onDragStart={handleDragStart}
          onDragEnd={onDragEnd}
          title="Drag to move block"
          className="flex items-center gap-1 rounded border border-zinc-300 bg-white pl-0.5 pr-1 py-0.5 cursor-grab font-medium text-zinc-700"
        >
          <GripVertical size={12} aria-hidden />
          {blockLabel(block)}
          <button
            onClick={onRemove}
            aria-label="Remove block"
            title="Remove block"
            className="ml-1 rounded p-0.5 text-zinc-500 hover:bg-zinc-100 hover:text-alert"
          >
            <X size={12} aria-hidden />
          </button>
        </span>
      ) : (
        <span className="font-medium">{blockLabel(block)}</span>
      )}
      <div className="flex-1 h-px bg-zinc-300" />
    </div>
  );
}

// Where a block can start, in Edit blocks mode. With a mouse it shows on hover or focus; on phones it always shows
export function AddBlockGap({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="relative h-6 flex items-center justify-center [@media(hover:hover)]:opacity-0 hover:opacity-100 focus-within:opacity-100">
      <div className="absolute inset-x-0 top-1/2 h-px bg-zinc-200" />
      <button
        onClick={onAdd}
        className="relative text-xs leading-none px-2 py-0.5 rounded border border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100"
      >
        + block
      </button>
    </div>
  );
}
