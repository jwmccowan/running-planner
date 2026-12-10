import type { AutosaveStatus } from "../../use-autosave";
import AlertBanner from "./AlertBanner";
import NoticeBanner from "./NoticeBanner";

export type SaveBannersProps = {
  status: AutosaveStatus;
  // The plan was replaced by a newer version saved elsewhere
  reloaded: boolean;
  onRetry: () => void;
  onReload: () => void;
  onDismissReloaded: () => void;
};

// What happened to the latest save, when it's more than the header's save status can say
const SaveBanners = ({ status, reloaded, onRetry, onReload, onDismissReloaded }: SaveBannersProps) => {
  const failed = status === "failed";
  const forbidden = status === "forbidden";
  const conflict = status === "conflict";
  if (!failed && !reloaded && !forbidden && !conflict) return null;

  return (
    <div className="px-4 md:px-6 pt-4 flex flex-col gap-3">
      {failed && (
        <AlertBanner>
          <AlertBanner.Text>
            Your changes couldn&apos;t be saved. They&apos;re still here, so check your connection and try again.
          </AlertBanner.Text>
          <AlertBanner.Action onClick={onRetry}>Retry</AlertBanner.Action>
        </AlertBanner>
      )}
      {reloaded && (
        <NoticeBanner>
          <NoticeBanner.Text>
            This plan was changed somewhere else, e.g. by Claude, so it&apos;s been updated here. Undo starts again from
            now.
          </NoticeBanner.Text>
          <NoticeBanner.Action onClick={onDismissReloaded}>Dismiss</NoticeBanner.Action>
        </NoticeBanner>
      )}
      {forbidden && (
        <AlertBanner>
          <AlertBanner.Text>
            You can no longer change this plan, so your latest changes weren&apos;t saved. Reload to see the plan as it
            is.
          </AlertBanner.Text>
          <AlertBanner.Action onClick={onReload}>Reload</AlertBanner.Action>
        </AlertBanner>
      )}
      {conflict && (
        <AlertBanner>
          <AlertBanner.Text>
            This plan was changed somewhere else since you opened it, so your changes weren&apos;t saved. Reload to get
            the latest version. Unsaved changes here will be lost.
          </AlertBanner.Text>
          <AlertBanner.Action onClick={onReload}>Reload</AlertBanner.Action>
        </AlertBanner>
      )}
    </div>
  );
};

export default SaveBanners;
