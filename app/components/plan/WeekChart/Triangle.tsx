export type TriangleProps = {
  x: number;
  y: number;
  size?: number;
  className: string;
};

// ▲ pointing up, its tip at (x, y - size × 1.6)
const Triangle = ({ x, y, size = 4, className }: TriangleProps) => (
  <path d={`M${x - size} ${y}L${x + size} ${y}L${x} ${y - size * 1.6}Z`} className={className} />
);

export default Triangle;
