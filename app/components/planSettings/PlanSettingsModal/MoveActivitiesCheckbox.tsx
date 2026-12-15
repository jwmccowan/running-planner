export type MoveActivitiesCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

const MoveActivitiesCheckbox = ({ checked, onChange }: MoveActivitiesCheckboxProps) => (
  <label className="flex gap-2 items-center ml-27">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="text-ink-soft">Move activities and blocks with it</span>
  </label>
);

export default MoveActivitiesCheckbox;
