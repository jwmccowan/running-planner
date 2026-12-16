export type TodayCardProps = {
  name: string; // data-today-card, for tests
  title: string;
  children: React.ReactNode;
};

const TodayCard = ({ name, title, children }: TodayCardProps) => (
  <section data-today-card={name} aria-label={title} className="rounded-xl border border-line p-4">
    <h2 className="text-xs font-semibold text-muted mb-2">{title}</h2>
    {children}
  </section>
);

export default TodayCard;
