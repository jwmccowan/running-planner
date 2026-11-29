const VARIANTS = {
  primary: "rounded bg-blue-600 text-white hover:bg-blue-700",
  danger: "rounded bg-red-600 text-white hover:bg-red-700",
  quiet: "text-zinc-600 hover:text-zinc-900",
};

export default function Button({
  variant,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant: keyof typeof VARIANTS }) {
  return (
    <button
      {...props}
      className={`px-4 py-1.5 text-sm disabled:opacity-40 disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  );
}
