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

export type FrameSize = {
  width: number;
  height: number;
  top: number;
  bottom: number; // px under the plot
  labelRoom: number; // px on the right for axis labels
  weeks: number;
};

export const chartFrame = ({ width, height, top, bottom, labelRoom, weeks }: FrameSize): Frame => {
  const columnWidth = weeks > 0 ? (width - labelRoom) / weeks : 0;
  return {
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
};
