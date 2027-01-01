import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";

import {
  setThemePreference,
  ThemePreference,
  useThemePreference,
} from "@/lib/theme";

const OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}[] = [
  { value: "light", label: "Light theme", icon: Sun },
  { value: "dark", label: "Dark theme", icon: Moon },
  { value: "system", label: "Match system theme", icon: Monitor },
];

// Cycles through the three, for places with room for one button.
export const ThemeToggle = ({
  className = "",
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) => {
  const preference = useThemePreference();
  const index = OPTIONS.findIndex((option) => option.value === preference);
  const { label, icon: Icon } = OPTIONS[index];
  const next = OPTIONS[(index + 1) % OPTIONS.length];

  return (
    <button
      type="button"
      onClick={() => setThemePreference(next.value)}
      title={`${label}. Switch to ${next.label.toLowerCase()}.`}
      aria-label={`${label}. Switch to ${next.label.toLowerCase()}.`}
      className={`flex items-center gap-2.5 rounded-lg p-2 ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {showLabel && label}
    </button>
  );
};
