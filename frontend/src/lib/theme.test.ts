import { afterEach, describe, expect, it } from "vitest";

import { getThemePreference, readableOn, setThemePreference } from "./theme";

describe("theme", () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("puts the chosen mode on the page and remembers it", () => {
    setThemePreference("dark");

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(getThemePreference()).toBe("dark");

    setThemePreference("light");

    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("picks text that can be read on the accent colour", () => {
    expect(readableOn("#4f46e5")).toBe("#ffffff");
    expect(readableOn("#fde047")).toBe("#0f172a");
  });
});
