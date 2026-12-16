export type ChartTextProps = {
  x: number;
  y: number;
  children: React.ReactNode;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  className?: string;
};

// A label with a halo in the page's colour, so it reads over bars and lines
const ChartText = ({ x, y, children, anchor = "middle", weight = 500, className = "fill-muted" }: ChartTextProps) => (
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

export default ChartText;
