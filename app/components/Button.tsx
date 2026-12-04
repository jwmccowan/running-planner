const VARIANTS = {
  primary: "rounded bg-volt text-on-volt font-medium hover:bg-volt-strong",
  danger: "rounded bg-alert text-paper hover:bg-alert-strong",
  quiet: "text-muted hover:text-ink",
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
