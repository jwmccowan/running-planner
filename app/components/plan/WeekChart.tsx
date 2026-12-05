"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The frame every week chart shares: one column per week, in pixels, so text and marks stay crisp.
// The right edge has room for axis labels
export type Frame = {
  width: number;
  height: number;
  top: number;
  bottom: number; // y of the baseline
  plotHeight: number;
  columnWidth: number;
  barWidth: number;
  right: number; // x where the plot ends and labels begin
  x: (i: number) => number; // left of a week's column
  cx: (i: number) => number; // its middle
};

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// A label with a white halo, so it reads over bars and lines
export function ChartText({
  x,
  y,
  children,
  anchor = "middle",
  weight = 500,
  className = "fill-muted",
}: {
  x: number;
  y: number;
  children: React.ReactNode;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  className?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={11.5}
      fontWeight={weight}
      textAnchor={anchor}
      className={className}
      style={{ paintOrder: "stroke", stroke: "var(--color-paper)", strokeWidth: 3 }}
    >
      {children}
    </text>
  );
}

// ▲ pointing up, its tip at (x, y - size × 1.6)
export function Triangle({ x, y, size = 4, className }: { x: number; y: number; size?: number; className: string }) {
  return <path d={`M${x - size} ${y}L${x + size} ${y}L${x} ${y - size * 1.6}Z`} className={className} />;
}

export default function WeekChart({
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
}: {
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
}) {
  const [outer, outerWidth] = useWidth<HTMLDivElement>();
  const scroller = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLButtonElement | null)[]>([]);
  const [keyboardIndex, setKeyboardIndex] = useState(0);
  const width = Math.max(outerWidth, minColumn * weeks + labelRoom);
  const columnWidth = weeks > 0 ? (width - labelRoom) / weeks : 0;
  const frame: Frame = {
    width,
    height,
    top,
    bottom: height - bottom,
    plotHeight: height - top - bottom,
    columnWidth,
    barWidth: Math.max(2, Math.min(columnWidth * 0.6, 30)),
    right: width - labelRoom,
    x: (i) => i * columnWidth,
    cx: (i) => i * columnWidth + columnWidth / 2,
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el || scrollToWeek === null || scrollToWeek === undefined || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = frame.cx(scrollToWeek) - el.clientWidth / 2;
    // Only when the week or the chart's size changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollToWeek, outerWidth]);

  function handleKeyDown(e: React.KeyboardEvent, i: number) {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: weeks - 1 }[e.key];
    if (next === undefined || next < 0 || next >= weeks) return;
    e.preventDefault();
    setKeyboardIndex(next);
    columns.current[next]?.focus();
    onHover?.(next);
  }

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
}
