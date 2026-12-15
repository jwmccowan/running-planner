import { bigStepText } from "@/lib/big-steps";
import { bigStepsAnswer } from "@/lib/insights";
import StepMark from "../StepMark";
import { usePlan } from "../plan-context";
import ChartCard from "./ChartCard";

export type BigStepsListProps = { focus: number | null };

// Big steps: each week and long run past a rule of thumb, with why and the distance that fits
const BigStepsList = ({ focus }: BigStepsListProps) => {
  const { steps, openWeek } = usePlan();
  return (
    <ChartCard id="big-steps" answer={bigStepsAnswer(steps)}>
      {steps.length === 0 ? (
        <p className="text-sm text-muted">
          These are rules of thumb. When a week or long run goes past one, it shows here with the distance that would fit.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {steps.map((step) => {
            const text = bigStepText(step);
            const focused = focus === step.week - 1;
            return (
              <li key={`${step.kind}${step.week}`}>
                <button
                  type="button"
                  data-big-step={step.kind}
                  aria-pressed={focused}
                  onClick={() => openWeek(step.week - 1)}
                  className={`grid w-full grid-cols-[1rem_minmax(0,1fr)] gap-1.5 rounded-lg border px-3 py-2 text-left text-[13px] leading-snug hover:border-ink ${
                    focused ? "border-ink" : "border-line"
                  }`}
                >
                  <StepMark level={step.level} />
                  <span>
                    <span className="font-semibold">{text.title}.</span> {text.detail}{" "}
                    <span className="text-ink-soft">{text.fit}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
};

export default BigStepsList;
