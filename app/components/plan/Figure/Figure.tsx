export type FigureProps = {
  name: string; // data-stat, for tests
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  className?: string; // on the value, e.g. its level's colour
  children?: React.ReactNode;
};

// Label small, value large (DESIGN.md: numbers are figures, not prose)
const Figure = ({ name, label, value, sub, className = "", children }: FigureProps) => (
  <div data-stat={name} className="min-w-0">
    <div className="text-xs text-muted">{label}</div>
    <div className={`text-xl font-bold leading-tight tracking-tight tabular-nums ${className}`}>{value}</div>
    {sub && <div className="text-xs text-ink-soft leading-snug">{sub}</div>}
    {children}
  </div>
);

export default Figure;
