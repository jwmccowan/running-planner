// What every Insights chart shares: the week marked in all of them (hovered, else the one in the panel), and
// how to say which week is hovered
export type InsightChartProps = {
  focus: number | null;
  onHover: (week: number | null) => void;
};
