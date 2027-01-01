import React from "react";

import type { ContractField, ContractRecord } from "@/types/contract";

import { JsonPropertyRow } from "./JsonPropertyRow";
import { fieldPath, getArrayPaths } from "./jsonSchema";

interface JsonPropertyTableProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
}

export const JsonPropertyTable = (props: JsonPropertyTableProps) => {
  const { record, canEdit, onUpdateRecord, onUpdateField, onDeleteField } =
    props;
  const arrayPaths = getArrayPaths(record);

  const toggleArray = (field: ContractField, isArray: boolean) => {
    const path = fieldPath(field);
    onUpdateRecord({
      format_settings: {
        ...record.format_settings,
        array_paths: isArray
          ? [...arrayPaths, path]
          : arrayPaths.filter((item) => item !== path),
      },
    });
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="border-b border-border bg-subtle text-[10px] uppercase tracking-wide text-muted-foreground">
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
            <JsonPropertyRow
              key={field.id}
              field={field}
              isArray={arrayPaths.includes(fieldPath(field))}
              canEdit={canEdit}
              onUpdateField={(patch) => onUpdateField(field.id, patch)}
              onToggleArray={(isArray) => toggleArray(field, isArray)}
              onDelete={() => onDeleteField(field.id)}
            />
          ))}
        </tbody>
      </table>
      {record.fields.length === 0 && (
        <p className="px-4 py-10 text-center text-xs text-muted-foreground">
          No JSON properties yet. Add the first property to start the schema.
        </p>
      )}
    </div>
  );
};
