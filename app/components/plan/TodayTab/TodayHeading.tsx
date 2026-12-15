import { parseDate } from "@/lib/dates";

export type TodayHeadingProps = {
  today: string;
  children: React.ReactNode; // where the plan is: its week, or when it starts or finished
};

// "Friday, Dec 4"
const dayTitle = (date: string) =>
  parseDate(date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

const TodayHeading = ({ today, children }: TodayHeadingProps) => (
  <div className="mb-1">
    <h2 className="text-lg font-bold">{dayTitle(today)}</h2>
    <p className="text-sm text-muted">{children}</p>
  </div>
);

export default TodayHeading;
