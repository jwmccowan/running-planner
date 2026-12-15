export type FieldProblemProps = { children: React.ReactNode };

// What's wrong with the field above it
const FieldProblem = ({ children }: FieldProblemProps) => <p className="text-alert">{children}</p>;

export default FieldProblem;
