import { limits } from "@/lib/limits";

export type KmInputProps = {
  id?: string;
  label?: string; // when no <label> names it
  value: string;
  onChange: (value: string) => void;
};

const KmInput = ({ id, label, value, onChange }: KmInputProps) => (
  <input
    id={id}
    aria-label={label}
    type="number"
    min={0}
    max={limits.maxActivityDistanceKm}
    step={0.1}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="w-20 border border-line-strong rounded px-2 py-0.5 text-sm"
  />
);

export default KmInput;
