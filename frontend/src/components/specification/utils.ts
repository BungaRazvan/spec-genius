export const formatReadableValue = (val: unknown, scope?: string): string => {
  if (val === null || val === undefined || val === "") {
    return "(empty)";
  }

  if (typeof val === "string") {
    return val;
  }

  if (scope === "schedules" && Array.isArray(val)) {
    if (val.length === 0) return "No schedules configured";

    return val
      .map((entry) => {
        if (Array.isArray(entry)) {
          const [name, cadence, tz, cron, enabled] = entry;
          return `${name || "Schedule"} · ${cadence || "manual"} (${tz || "UTC"})${cron ? ` [${cron}]` : ""} · ${enabled ? "Enabled" : "Disabled"}`;
        }

        return JSON.stringify(entry);
      })
      .join("\n");
  }

  return JSON.stringify(val, null, 2);
};

export const hasMeaningfulValue = (val: unknown): boolean =>
  val !== undefined && val !== null && val !== "";

export const formatValue = (val: unknown): string => {
  if (typeof val === "string") return val;
  return JSON.stringify(val, null, 2);
};
