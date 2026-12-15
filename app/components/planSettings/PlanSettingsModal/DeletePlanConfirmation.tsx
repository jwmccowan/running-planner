import Button from "../../Button";

export type DeletePlanConfirmationProps = {
  name: string;
  activityCount: number;
  deleting: boolean;
  onKeep: () => void;
  onDelete: () => void;
};

// Deleting a plan can't be undone, so it says what goes with it and asks first
const DeletePlanConfirmation = ({ name, activityCount, deleting, onKeep, onDelete }: DeletePlanConfirmationProps) => {
  const activities = activityCount === 1 ? "activity" : "activities";
  return (
    <div className="mt-6 text-sm border border-alert-line bg-alert-soft rounded p-3">
      <p className="text-alert">
        Delete &ldquo;{name}&rdquo;? {activityCount > 0 && `Its ${activityCount} ${activities} will be deleted too. `}
        This can&apos;t be undone.
      </p>
      <div className="flex justify-end gap-2 mt-3">
        <Button variant="quiet" onClick={onKeep} disabled={deleting}>
          Keep plan
        </Button>
        <Button variant="danger" onClick={onDelete} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete plan"}
        </Button>
      </div>
    </div>
  );
};

export default DeletePlanConfirmation;
