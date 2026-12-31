import React from "react";
import { Plus } from "lucide-react";

import type { ContractRecord } from "@/types/contract";

import { buildPreview, fieldPath } from "./jsonSchema";

interface JsonSchemaSettingsProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
  onAddField: () => void;
}

export const JsonSchemaSettings = (props: JsonSchemaSettingsProps) => {
  const { record, canEdit, onUpdateRecord, onAddField } = props;
  const config = record.format_settings;
  const rootType =
    typeof config.root_type === "string" ? config.root_type : "object";
  const allowAdditional = config.allow_additional_properties !== false;
  const paths = record.fields.map(fieldPath);
  const hasBadPaths =
    new Set(paths).size !== paths.length || paths.some((path) => !path.trim());
  const preview = buildPreview(record);

  return (
    <section className="rounded-lg border border-violet-200 bg-violet-50/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-violet-950">JSON schema</h2>
          <p className="mt-1 max-w-2xl text-xs text-violet-800">
            Define the JSON shape as properties. Use dots in a property path to
            create nested objects, for example{" "}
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
      {hasBadPaths && (
        <p role="alert" className="mt-3 text-xs font-medium text-red-700">
          JSON property paths must be present and unique before you can save.
        </p>
      )}
      <pre className="mt-3 max-h-40 overflow-auto rounded border border-violet-200 bg-slate-950 p-3 text-[11px] leading-5 text-violet-100">
        {JSON.stringify(rootType === "array" ? [preview] : preview, null, 2)}
      </pre>
    </section>
  );
};
