import React from "react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import type { FieldType, ImportPreview } from "@/types/contract";

export type ImportRecord = ImportPreview["records"][number];
type ImportField = ImportRecord["fields"][number];

/** Why a field's name cannot be used, or an empty string. */
export const nameProblem = (record: ImportRecord, index: number): string => {
  const name = record.fields[index].name.trim();
  if (!name) return "A name is required.";

  const repeated = record.fields.some(
    (field, other) => other !== index && field.name.trim() === name,
  );

  return repeated ? "This name is used twice." : "";
};

interface ImportPreviewTableProps {
  records: ImportRecord[];
  // As read from the file, which says what each field may be changed back to.
  detected: ImportRecord[];
  onChange: (records: ImportRecord[]) => void;
}

export const ImportPreviewTable = (props: ImportPreviewTableProps) => {
  const { records, detected, onChange } = props;
  const fieldTypes =
    useAppSelector(selectWorkspaceOptions)?.field_types ?? [];

  const update = (
    recordIndex: number,
    fieldIndex: number,
    patch: Partial<ImportField>,
  ) =>
    onChange(
      records.map((record, r) =>
        r !== recordIndex
          ? record
          : {
              ...record,
              fields: record.fields.map((field, f) =>
                f === fieldIndex ? { ...field, ...patch } : field,
              ),
            },
      ),
    );

  return (
    <div className="space-y-4">
      {records.map((record, r) => (
        <section key={record.order}>
          <h3 className="text-xs font-semibold text-foreground">
            {record.name} · {record.fields.length} fields
          </h3>
          <table className="mt-1 w-full table-fixed text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="w-1/2 py-1 font-medium">Field</th>
                <th className="py-1 font-medium">Type</th>
                <th className="w-20 py-1 text-center font-medium">Required</th>
              </tr>
            </thead>
            <tbody>
              {record.fields.map((field, f) => {
                const original = detected[r].fields[f];
                const problem = nameProblem(record, f);
                const { format, allowed_values } = field.validation_rules;
                // An enum needs allowed values, which only the file can give.
                const types = fieldTypes.filter(
                  (option) =>
                    option.value !== "enum" || original.field_type === "enum",
                );

                if (!types.some((option) => option.value === field.field_type))
                  types.push({
                    value: field.field_type,
                    label: field.field_type,
                  });

                return (
                  <tr key={f} className="border-t border-line-faint align-top">
                    <td className="py-1.5 pr-3">
                      <input
                        type="text"
                        value={field.name}
                        maxLength={255}
                        aria-label={`Name of field ${original.name}`}
                        aria-invalid={Boolean(problem)}
                        onChange={(event) =>
                          update(r, f, { name: event.target.value })
                        }
                        className="w-full rounded-md border border-border px-2 py-1 font-mono aria-invalid:border-red-400"
                      />
                      {problem && (
                        <span className="mt-0.5 block text-red-700">
                          {problem}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3">
                      <select
                        value={field.field_type}
                        aria-label={`Type of field ${original.name}`}
                        onChange={(event) => {
                          const type = event.target.value as FieldType;
                          // A format or list of values only fits its own type.
                          update(r, f, {
                            field_type: type,
                            validation_rules:
                              type === original.field_type
                                ? original.validation_rules
                                : {},
                          });
                        }}
                        className="w-full rounded-md border border-border bg-card px-2 py-1"
                      >
                        {types.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {(format || allowed_values) && (
                        <span className="mt-0.5 block break-words text-muted-foreground">
                          {format ?? allowed_values?.join(", ")}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-center">
                      <input
                        type="checkbox"
                        checked={field.required}
                        aria-label={`Field ${original.name} is required`}
                        onChange={(event) =>
                          update(r, f, { required: event.target.checked })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
};
