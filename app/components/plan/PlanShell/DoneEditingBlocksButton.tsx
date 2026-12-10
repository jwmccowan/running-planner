export type DoneEditingBlocksButtonProps = {
  onClick: () => void;
};

// Shown in the header while editing blocks, so the way out is in view
const DoneEditingBlocksButton = ({ onClick }: DoneEditingBlocksButtonProps) => (
  <button onClick={onClick} className="px-2.5 py-1 text-sm rounded-full bg-ink text-paper hover:bg-ink-soft">
    Done editing blocks
  </button>
);

export default DoneEditingBlocksButton;
