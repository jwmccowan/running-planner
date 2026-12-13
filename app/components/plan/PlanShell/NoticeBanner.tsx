export type NoticeBannerProps = {
  children: React.ReactNode;
};

// Something that happened to the plan that's worth knowing, in neutral colours
const NoticeBanner = ({ children }: NoticeBannerProps) => (
  <div role="status" className="text-sm border border-line bg-surface rounded p-3 flex items-center gap-3">
    {children}
  </div>
);

const NoticeBannerText = ({ children }: NoticeBannerProps) => <p className="text-ink">{children}</p>;

type NoticeBannerActionProps = {
  onClick: () => void;
  children: React.ReactNode;
};

const NoticeBannerAction = ({ onClick, children }: NoticeBannerActionProps) => (
  <button
    onClick={onClick}
    className="ml-auto px-3 py-1 rounded border border-line-strong text-ink hover:bg-paper whitespace-nowrap"
  >
    {children}
  </button>
);

NoticeBanner.Text = NoticeBannerText;
NoticeBanner.Action = NoticeBannerAction;

export default NoticeBanner;
