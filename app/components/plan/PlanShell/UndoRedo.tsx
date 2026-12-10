import { Redo2, Undo2 } from "lucide-react";

export type UndoRedoProps = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

const BUTTON = "p-1.5 rounded text-ink-soft hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed";

const UndoRedo = ({ canUndo, canRedo, onUndo, onRedo }: UndoRedoProps) => (
  <div className="flex items-center gap-1 md:ml-auto">
    <button onClick={onUndo} disabled={!canUndo} aria-label="Undo" title="Undo (Cmd+Z)" className={BUTTON}>
      <Undo2 size={18} aria-hidden />
    </button>
    <button onClick={onRedo} disabled={!canRedo} aria-label="Redo" title="Redo (Cmd+Shift+Z)" className={BUTTON}>
      <Redo2 size={18} aria-hidden />
    </button>
  </div>
);

export default UndoRedo;
