export type HereTagProps = {
  children: React.ReactNode;
  className?: string;
};

// Where you are, in volt with ink on it (DESIGN.md)
const HereTag = ({ children, className = "" }: HereTagProps) => (
  <span
    className={`${className} inline-block rounded-full bg-volt px-1.5 text-xs font-semibold leading-5 text-on-volt whitespace-nowrap`}
  >
    {children}
  </span>
);

export default HereTag;
