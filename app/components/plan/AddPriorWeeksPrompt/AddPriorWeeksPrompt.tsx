"use client";

export type AddPriorWeeksPromptProps = {
  onClick: () => void;
};

const AddPriorWeeksPrompt = ({ onClick }: AddPriorWeeksPromptProps) => (
  <button
    onClick={(e) => {
      // It sits inside a calendar row that opens its week
      e.stopPropagation();
      onClick();
    }}
    title="Your running before the plan starts, so early weeks have something to compare against"
    className="text-xs link"
  >
    Add prior weeks
  </button>
);

export default AddPriorWeeksPrompt;
