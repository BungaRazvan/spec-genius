import type { ContractField } from "@/types/contract";

export const getExcelColumnLabel = (index: number): string => {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
};

export const getValidationSummary = (field: ContractField): string => {
  const rules = field.validation_rules;
  const parts = [
    rules.format,
    rules.pattern ? `Pattern: ${rules.pattern}` : null,
    rules.allowed_values?.length
      ? `Values: ${rules.allowed_values.join(", ")}`
      : null,
    rules.min != null || rules.max != null
      ? `Range: ${rules.min ?? "-inf"} to ${rules.max ?? "inf"}`
      : null,
  ].filter((part): part is string => Boolean(part));
  return parts.join(" · ") || "No rule set";
};
