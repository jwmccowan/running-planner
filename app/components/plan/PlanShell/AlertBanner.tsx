export type AlertBannerProps = {
  children: React.ReactNode;
};

// A save that didn't go through. Its action goes last: <AlertBanner>…<AlertBanner.Action /></AlertBanner>
const AlertBanner = ({ children }: AlertBannerProps) => (
  <div className="text-sm border border-alert-line bg-alert-soft rounded p-3 flex items-center gap-3">{children}</div>
);

const AlertBannerText = ({ children }: AlertBannerProps) => <p className="text-alert">{children}</p>;

type AlertBannerActionProps = {
  onClick: () => void;
  children: React.ReactNode;
};

const AlertBannerAction = ({ onClick, children }: AlertBannerActionProps) => (
  <button onClick={onClick} className="ml-auto px-3 py-1 rounded bg-alert text-paper hover:bg-alert-strong whitespace-nowrap">
    {children}
  </button>
);

AlertBanner.Text = AlertBannerText;
AlertBanner.Action = AlertBannerAction;

export default AlertBanner;
