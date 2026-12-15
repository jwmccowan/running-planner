export type SwatchShape = "square" | "dot" | "ring" | "line" | "dash";

const SHAPE_STYLES = {
  square: "size-2.5 rounded-sm",
  dot: "size-2.5 rounded-full",
  ring: "size-2.5 rounded-full border-[1.5px] bg-paper",
  line: "w-3.5 border-t-2",
  dash: "w-3.5 border-t-2 border-dashed",
} satisfies Record<SwatchShape, string>;

export type KeySwatchProps = {
  // The colour, as a background or border class
  className: string;
  shape?: SwatchShape;
  children: React.ReactNode;
};

// One item of a chart's key: a mark in the chart's colour, then what it means
const KeySwatch = ({ className, shape = "square", children }: KeySwatchProps) => (
  <li className="flex items-center gap-1.5">
    <span className={`inline-block ${SHAPE_STYLES[shape]} ${className}`} />
    {children}
  </li>
);

export default KeySwatch;
