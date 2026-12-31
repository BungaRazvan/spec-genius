import React from "react";

import type { ImportPreview } from "@/types/contract";

export const ImportPreviewTable = ({ preview }: { preview: ImportPreview }) => (
  <div className="space-y-3">
    {preview.records.map((record) => (
      <section key={record.order}>
        <h3 className="text-xs font-semibold text-slate-900">
          {record.name} · {record.fields.length} fields
        </h3>
        <table className="mt-1 w-full table-fixed text-left text-xs">
          <thead className="text-slate-500">
            <tr>
              <th className="w-1/2 py-1 font-medium">Field</th>
              <th className="py-1 font-medium">Type</th>
              <th className="py-1 font-medium">Required</th>
            </tr>
          </thead>
          <tbody>
            {record.fields.map((field) => (
              <tr key={field.name} className="border-t border-slate-100">
                <td className="break-words py-1 pr-2 font-mono">
                  {field.name}
                </td>
                <td className="break-words py-1 pr-2">
                  {field.field_type}
                  {field.validation_rules.format &&
                    ` (${field.validation_rules.format})`}
                  {field.validation_rules.allowed_values && (
                    <span className="block text-slate-500">
                      {field.validation_rules.allowed_values.join(", ")}
                    </span>
                  )}
                </td>
                <td className="py-1">{field.required ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    ))}
  </div>
);
