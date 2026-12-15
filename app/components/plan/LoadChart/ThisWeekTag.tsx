export type ThisWeekTagProps = {
  // The week's centre, and the chart's size, to keep the tag inside it
  x: number;
  width: number;
  height: number;
};

// The volt "This week" tag under this week's bar
const ThisWeekTag = ({ x, width, height }: ThisWeekTagProps) => {
  const centre = Math.min(Math.max(x, 32), width - 32);
  return (
    <g data-chart-this-week>
      <rect x={centre - 30} y={height - 17} width={60} height={16} rx={8} className="fill-volt" />
      <text x={centre} y={height - 5} fontSize={11} fontWeight={600} textAnchor="middle" className="fill-on-volt">
        This week
      </text>
    </g>
  );
};

export default ThisWeekTag;
