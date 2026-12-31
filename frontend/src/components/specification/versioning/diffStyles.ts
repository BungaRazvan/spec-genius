import type { ContractDiffChange } from "../types";

// Border, badge and pill that describe one change.
export const getDiffStyles = (change: ContractDiffChange) => {
  const isBreaking = change.impact === "breaking";
  const isDocsOnly = change.impact === "note";
  const cardBorder = isBreaking
    ? "border-rose-200 bg-white"
    : isDocsOnly
      ? "border-amber-200 bg-white"
      : "border-emerald-200 bg-white";

  const isRename =
    change.scope === "field_renamed" ||
    change.scope === "record_renamed" ||
    change.scope === "title_renamed";
  const isAdd =
    change.scope === "field_added" || change.scope === "record_added";
  const isRemove =
    change.scope === "field_removed" || change.scope === "record_removed";

  const statusBadge = isRename
    ? {
        text: "~ RENAMED",
        cls: "bg-indigo-100 text-indigo-800",
      }
    : isAdd
      ? {
          text: "+ ADDED",
          cls: "bg-emerald-100 text-emerald-800",
        }
      : isRemove
        ? {
            text: "- REMOVED",
            cls: "bg-rose-100 text-rose-800",
          }
        : {
            text: "~ MODIFIED",
            cls: "bg-amber-100 text-amber-900",
          };

  const impactPill = isBreaking
    ? { text: "Breaking", cls: "bg-rose-600 text-white" }
    : isDocsOnly
      ? {
          text: "Docs / Notes",
          cls: "bg-emerald-700 text-white",
        }
      : { text: "Additive", cls: "bg-sky-700 text-white" };

  return { cardBorder, statusBadge, impactPill };
};
