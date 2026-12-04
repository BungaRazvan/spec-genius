import React from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ContractField,
  ContractRecord,
  FieldType,
} from "../../../types/contract";
import { useAppSelector } from "../../../lib/hooks";
import { selectWorkspaceOptions } from "../../../store/auth/selectors";

interface JsonSchemaBuilderProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
  onAddField: () => void;
}

const pathDepth = (field: ContractField) =>
  Math.max(0, (field.target_name || field.name).split(".").length - 1);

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

const JsonSchemaBuilder = (props: JsonSchemaBuilderProps) => {
  const {
    record,
    canEdit,
    onUpdateRecord,
    onUpdateField,
    onDeleteField,
    onAddField,
  } = props;
  const options = useAppSelector(selectWorkspaceOptions);
  const config = record.format_settings;
  const rootType =
    typeof config.root_type === "string" ? config.root_type : "object";
  const allowAdditional = config.allow_additional_properties !== false;
  const arrayPaths = Array.isArray(config.array_paths)
    ? config.array_paths.filter(
        (path): path is string => typeof path === "string",
      )
    : [];
  const hasDuplicatePaths =
    new Set(record.fields.map((field) => field.target_name || field.name))
      .size !== record.fields.length;
  const hasInvalidPaths = record.fields.some(
    (field) => !(field.target_name || field.name).trim(),
  );
  const preview = record.fields.reduce<Record<string, unknown>>(
    (result, field) => {
      const path = (field.target_name || field.name).trim();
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
    },
    {},
  );

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-violet-200 bg-violet-50/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-violet-950">
              JSON schema
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-violet-800">
              Define the JSON shape as properties. Use dots in a property path
              to create nested objects, for example{" "}
              <code>customer.address.city</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={!canEdit}
            onClick={onAddField}
            className="inline-flex items-center gap-1 rounded-md bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add property
          </button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="block text-[11px] font-semibold text-violet-900">
              Root value
            </span>
            <select
              disabled={!canEdit}
              value={rootType}
              onChange={(event) =>
                onUpdateRecord({
                  format_settings: { ...config, root_type: event.target.value },
                })
              }
              className="w-full rounded border border-violet-200 bg-white px-2 py-1.5 text-xs"
            >
              <option value="object">Object</option>
              <option value="array">Array</option>
            </select>
          </label>
          <label className="flex items-end gap-2 pb-1 text-xs text-violet-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={allowAdditional}
              onChange={(event) =>
                onUpdateRecord({
                  format_settings: {
                    ...config,
                    allow_additional_properties: event.target.checked,
                  },
                })
              }
            />
            Allow properties not listed here
          </label>
        </div>
        {(hasDuplicatePaths || hasInvalidPaths) && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            JSON property paths must be present and unique before you can save.
          </p>
        )}
        <pre className="mt-3 max-h-40 overflow-auto rounded border border-violet-200 bg-slate-950 p-3 text-[11px] leading-5 text-violet-100">
          {JSON.stringify(rootType === "array" ? [preview] : preview, null, 2)}
        </pre>
      </section>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Property path</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2 text-center">Required</th>
              <th className="px-3 py-2 text-center">Array</th>
              <th className="px-3 py-2">Notes</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {record.fields.map((field) => (
              <tr
                key={field.id}
                className="border-b border-slate-100 last:border-0"
              >
                <td className="px-3 py-2">
                  <input
                    disabled={!canEdit}
                    value={field.target_name || field.name}
                    onChange={(event) =>
                      onUpdateField(field.id, {
                        target_name: event.target.value,
                        name: event.target.value.split(".").pop() || field.name,
                      })
                    }
                    style={{ paddingLeft: `${pathDepth(field) * 14 + 6}px` }}
                    className="w-full rounded border border-transparent bg-slate-50 py-1 font-mono text-xs focus:border-violet-300 focus:bg-white focus:outline-none"
                    placeholder="customer.address.city"
                  />
                </td>
                <td className="px-3 py-2">
                  <select
                    disabled={!canEdit}
                    value={field.field_type}
                    onChange={(event) =>
                      onUpdateField(field.id, {
                        field_type: event.target.value as FieldType,
                      })
                    }
                    className="rounded border border-slate-200 bg-white px-2 py-1"
                  >
                    {options?.field_types.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2 text-center">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={field.required}
                    onChange={(event) =>
                      onUpdateField(field.id, {
                        required: event.target.checked,
                      })
                    }
                  />
                </td>
                <td className="px-3 py-2 text-center">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={arrayPaths.includes(
                      field.target_name || field.name,
                    )}
                    aria-label={`Array property ${field.name}`}
                    onChange={(event) => {
                      const path = field.target_name || field.name;
                      const nextPaths = event.target.checked
                        ? [...arrayPaths, path]
                        : arrayPaths.filter((item) => item !== path);
                      onUpdateRecord({
                        format_settings: { ...config, array_paths: nextPaths },
                      });
                    }}
                  />
                </td>
                <td className="max-w-[260px] px-3 py-2 text-slate-500">
                  <span className="block truncate">
                    {field.business_note || field.technical_note || "No notes"}
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    disabled={!canEdit}
                    aria-label={`Delete ${field.name}`}
                    onClick={() => onDeleteField(field.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {record.fields.length === 0 && (
          <p className="px-4 py-10 text-center text-xs text-slate-500">
            No JSON properties yet. Add the first property to start the schema.
          </p>
        )}
      </div>
    </div>
  );
};

export default JsonSchemaBuilder;
