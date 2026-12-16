import { Check, Minus } from "lucide-react";
import type { ActivityStatus } from "@/lib/types";

export type StatusGlyphProps = {
  status: ActivityStatus | undefined;
};

const StatusGlyph = ({ status }: StatusGlyphProps) => {
  if (status === "completed") return <Check size={15} strokeWidth={3} aria-hidden />;
  if (status === "missed") return <Minus size={15} strokeWidth={2.5} aria-hidden />;
  return null;
};

export default StatusGlyph;
