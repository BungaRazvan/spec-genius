import React from "react";

import type { ContractField } from "@/types/contract";
import type { PortalContract } from "@/types/review";

import type { CommentAnchor } from "../review/CommentThread";
import { NoteText } from "../specification/notes/NoteText";

const rules = (field: ContractField) =>
  Object.entries(field.validation_rules)
    .filter(([, value]) => value !== null && value !== "")
    .map(
      ([key, value]) =>
        `${key.replace(/_/g, " ")}: ${
          Array.isArray(value) ? value.join(", ") : String(value)
        }`,
    )
    .join("; ");

/** The specification in words, without the builder's controls. */
export const SpecView = ({
  contract,
  commentCounts,
  onDiscuss,
}: {
  contract: PortalContract;
  commentCounts: Record<string, number>;
  onDiscuss: (anchor: CommentAnchor) => void;
}) => (
  <div className="space-y-4">
    <dl className="grid gap-3 rounded-xl border border-border bg-card p-4 text-xs sm:grid-cols-4">
      {[
        ["File type", contract.format.toUpperCase()],
        ["Encoding", contract.encoding],
        ["File name", contract.filename_pattern || "Any"],
        [
          "Delivery",
          [
            contract.delivery_method.replace(/_/g, " "),
            ...contract.schedules.map(
              (item) => `${item.cadence} (${item.timezone})`,
            ),
          ].join(", "),
        ],
      ].map(([term, value]) => (
        <div key={term}>
          <dt className="font-semibold text-muted-foreground">{term}</dt>
          <dd className="mt-0.5 break-all text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
    {contract.description && (
      <p className="whitespace-pre-wrap text-xs text-body">
        {contract.description}
      </p>
    )}

    {contract.records.map((record) => (
      <section
        key={record.id}
        className="overflow-x-auto rounded-xl border border-border bg-card"
      >
        <h2 className="border-b border-line-faint px-4 py-2 text-sm font-bold text-foreground">
          {record.name}
          {record.description && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {record.description}
            </span>
          )}
        </h2>
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              {["Field", "Type", "Required", "Rules", "Meaning", ""].map(
                (heading) => (
                  <th key={heading} className="px-4 py-2 font-semibold">
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {record.fields.map((field) => (
              <tr
                key={field.id}
                className="border-t border-line-faint align-top"
              >
                <td className="px-4 py-2 font-mono font-semibold">
                  <span
                    className={field.is_deprecated ? "line-through" : undefined}
                  >
                    {field.name}
                  </span>
                </td>
                <td className="px-4 py-2">{field.field_type}</td>
                <td className="px-4 py-2">
                  {field.required ? "Yes" : "No"}
                  {field.nullable ? ", may be empty" : ""}
                </td>
                <td className="px-4 py-2 break-all">{rules(field) || "—"}</td>
                <td className="px-4 py-2">
                  {field.business_note && (
                    <NoteText text={field.business_note} />
                  )}
                  {field.sample_config.value != null &&
                    field.sample_config.value !== "" && (
                      <span className="block text-muted-foreground">
                        Example: {String(field.sample_config.value)}
                      </span>
                    )}
                </td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      onDiscuss({
                        record_lineage: record.id,
                        field_lineage: field.id,
                      })
                    }
                    className="whitespace-nowrap font-semibold text-brand-700"
                  >
                    Comment
                    {commentCounts[field.id]
                      ? ` (${commentCounts[field.id]})`
                      : ""}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    ))}
  </div>
);
