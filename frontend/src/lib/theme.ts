import { useEffect, useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";

const KEY = "theme";
const listeners = new Set<() => void>();
let forcedLight = 0;

const systemDark = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;

export const getThemePreference = (): ThemePreference => {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage can be blocked; follow the system.
  }
  return "system";
};

const apply = () => {
  const preference = getThemePreference();
  const dark =
    forcedLight === 0 &&
    (preference === "dark" ||
      (preference === "system" && Boolean(systemDark()?.matches)));
  document.documentElement.classList.toggle("dark", dark);
};

export const setThemePreference = (preference: ThemePreference) => {
  try {
    window.localStorage.setItem(KEY, preference);
  } catch {
    // Not remembered, which is all that can be done.
  }
  apply();
  listeners.forEach((listener) => listener());
};

export const startTheme = () => {
  apply();
  systemDark()?.addEventListener("change", apply);
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useThemePreference = () =>
  useSyncExternalStore(subscribe, getThemePreference);

// For pages designed in light only.
export const useLightOnly = () => {
  useEffect(() => {
    forcedLight += 1;
    apply();
    return () => {
      forcedLight -= 1;
      apply();
    };
  }, []);
};

const HEX = /^#[0-9a-f]{6}$/i;

// Dark or white text, whichever reads better on the colour.
export const readableOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.3 ? "#0f172a" : "#ffffff";
};

// Puts a workspace's accent colour on the page while the caller is mounted.
export const useBrandColor = (color: string | null | undefined) => {
  useEffect(() => {
    if (!color || !HEX.test(color)) return;
    const { style } = document.documentElement;
    style.setProperty("--brand", color);
    style.setProperty("--brand-foreground", readableOn(color));
    return () => {
      style.removeProperty("--brand");
      style.removeProperty("--brand-foreground");
    };
  }, [color]);
};
