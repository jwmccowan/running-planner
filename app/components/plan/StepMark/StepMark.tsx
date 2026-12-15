export type StepMarkProps = {
  level: "warning" | "alert";
  label?: string; // the step in words, when nothing beside the ▲ says it
};

const STEP_COLOR = { warning: "text-warning", alert: "text-alert" } as const satisfies Record<StepMarkProps["level"], string>;

// A big step's ▲: amber, or red for a much bigger one. Never colour alone, so the level is also in words
const StepMark = ({ level, label }: StepMarkProps) => (
  <span
    role={label ? "img" : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    title={label}
    data-step={level}
    className={`font-bold ${STEP_COLOR[level]}`}
  >
    ▲
  </span>
);

export default StepMark;
