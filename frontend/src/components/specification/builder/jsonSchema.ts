import type { ContractField, ContractRecord } from "@/types/contract";

export const fieldPath = (field: ContractField) =>
  field.target_name || field.name;

export const pathDepth = (field: ContractField) =>
  Math.max(0, fieldPath(field).split(".").length - 1);

const sampleValue = (field: ContractField): unknown => {
  switch (field.field_type) {
    case "integer":
      return 0;
    case "decimal":
      return 0;
    case "boolean":
      return false;
    case "date":
      return "2026-01-01";
    case "datetime":
      return "2026-01-01T00:00:00Z";
    default:
      return field.sample_config.value ?? "example";
  }
};

export const getArrayPaths = (record: ContractRecord): string[] => {
  const paths = record.format_settings.array_paths;

  return Array.isArray(paths)
    ? paths.filter((path): path is string => typeof path === "string")
    : [];
};

// A sample document shaped by the dotted property paths.
export const buildPreview = (record: ContractRecord) => {
  const arrayPaths = getArrayPaths(record);

  return record.fields.reduce<Record<string, unknown>>((result, field) => {
    const path = fieldPath(field).trim();
    if (!path) return result;
    const parts = path.split(".");
    let cursor = result;
    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        const value = sampleValue(field);
        cursor[part] = arrayPaths.includes(path) ? [value] : value;
      } else {
        cursor[part] ??= {};
        if (typeof cursor[part] === "object" && cursor[part] !== null) {
          cursor = cursor[part] as Record<string, unknown>;
        }
      }
    });
    return result;
  }, {});
};
