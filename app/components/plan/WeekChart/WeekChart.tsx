"use client";

import { useRef, useState } from "react";
import { useElementWidth } from "@/app/hooks/useElementWidth";
import { chartFrame, type Frame } from "./frame";
import { useScrollToMiddle } from "./useScrollToMiddle";

export type WeekChartProps = {
  weeks: number;
  height: number;
  top?: number;
  bottom?: number;
  labelRoom?: number; // px on the right for axis labels
  minColumn?: number; // px: narrower than this and the chart scrolls sideways inside itself
  focus: number | null; // the week marked across charts
  currentWeek: number | null; // gets a volt mark under its column
  label: string; // the chart's name for screen readers
  weekLabel: (i: number) => string;
  onHover?: (i: number | null) => void;
  onSelect: (i: number) => void;
  scrollToWeek?: number | null; // a chart that scrolls opens with this week in the middle
  children: (frame: Frame) => React.ReactNode;
};

// The frame and columns every week chart shares: one button per week, a mark for the week in focus and this
// week, and arrow keys between weeks. Scrolls sideways inside itself when the columns would be too narrow
const WeekChart = ({
  weeks,
  height,
  top = 16,
  bottom = 10,
  labelRoom = 40,
  minColumn = 0,
  focus,
  currentWeek,
  label,
  weekLabel,
  onHover,
  onSelect,
  scrollToWeek,
  children,
}: WeekChartProps) => {
  const outer = useRef<HTMLDivElement>(null);
  const outerWidth = useElementWidth(outer);
  const scroller = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLButtonElement | null)[]>([]);
  const [keyboardIndex, setKeyboardIndex] = useState(0);
  const width = Math.max(outerWidth, minColumn * weeks + labelRoom);
  const frame = chartFrame({ width, height, top, bottom, labelRoom, weeks });
  const columnWidth = frame.columnWidth;

  const scrollTo = scrollToWeek === null || scrollToWeek === undefined ? null : frame.cx(scrollToWeek);
  useScrollToMiddle(scroller, scrollTo, outerWidth);

  const handleKeyDown = (e: React.KeyboardEvent, i: number) => {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: weeks - 1 }[e.key];
    if (next === undefined || next < 0 || next >= weeks) return;
    e.preventDefault();
    setKeyboardIndex(next);
    columns.current[next]?.focus();
    onHover?.(next);
  };

  return (
    <div ref={outer} className="w-full">
      <div ref={scroller} data-chart-scroller className="overflow-x-auto">
        <div className="relative" style={{ width: outerWidth ? width : "100%", height }} onPointerLeave={() => onHover?.(null)}>
          {outerWidth > 0 && (
            <svg width={width} height={height} className="block" aria-hidden>
              {focus !== null && (
                <rect x={frame.x(focus)} y={0} width={columnWidth} height={height} className="fill-ink" opacity={0.05} />
              )}
              {children(frame)}
              {currentWeek !== null && (
                <rect
                  data-chart-this-week
                  x={frame.cx(currentWeek) - Math.max(10, frame.barWidth) / 2}
                  y={height - 5}
                  width={Math.max(10, frame.barWidth)}
                  height={5}
                  rx={2.5}
                  className="fill-volt"
                />
              )}
            </svg>
          )}
          <div role="group" aria-label={label} className="absolute inset-y-0 left-0 flex" style={{ width: frame.right }}>
            {Array.from({ length: weeks }, (_, i) => (
              <button
                key={i}
                ref={(el) => {
                  columns.current[i] = el;
                }}
                type="button"
                data-chart-week={i + 1}
                aria-label={weekLabel(i)}
                tabIndex={i === keyboardIndex ? 0 : -1}
                onPointerEnter={(e) => e.pointerType === "mouse" && onHover?.(i)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && onHover?.(i)}
                onBlur={() => onHover?.(null)}
                onKeyDown={(e) => handleKeyDown(e, i)}
                onClick={() => onSelect(i)}
                className="flex-1 h-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeekChart;
