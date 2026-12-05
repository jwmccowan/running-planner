"use client";

import { useId, useState } from "react";
import { currentThemeChoice, setThemeChoice, THEME_CHOICES, type ThemeChoice } from "@/lib/theme";

const LABELS: Record<ThemeChoice, { label: string; title: string }> = {
  auto: { label: "Auto", title: "Follow this device's light or dark setting" },
  day: { label: "Day", title: "Light on this device, whatever its setting" },
  night: { label: "Night", title: "Dark on this device, whatever its setting" },
};

// Day, Night, or Auto to follow the system (DESIGN.md: Day and Night). Remembered on this device.
// Only rendered on the client (in an open menu), so it can read the choice the head script applied
export default function AppearanceSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>(currentThemeChoice);
  const labelId = useId();

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2">
      <span id={labelId} className="text-muted">
        Appearance
      </span>
      <div role="group" aria-labelledby={labelId} className="inline-flex gap-0.5 rounded-md bg-surface p-0.5">
        {THEME_CHOICES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={choice === option}
            title={LABELS[option].title}
            onClick={() => {
              setThemeChoice(option);
              setChoice(option);
            }}
            className={`rounded px-2 py-0.5 text-xs font-semibold ${
              choice === option ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink"
            }`}
          >
            {LABELS[option].label}
          </button>
        ))}
      </div>
    </div>
  );
}
