import React from "react";

import type { ContractFormat, ContractRecord } from "@/types/contract";

interface RecordNotesPanelProps {
  format: ContractFormat;
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

export const RecordNotesPanel = (props: RecordNotesPanelProps) => {
  const { format, record, canEdit, onUpdateRecord } = props;

  return (
    <div
      data-collab-row={`notes:${record.id}`}
      className="mt-3 rounded-lg border border-brand-200 bg-brand-50/40 p-3"
    >
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-brand-950">
          {format === "excel" ? "Sheet description" : "Record description"}
        </span>
        <textarea
          rows={3}
          disabled={!canEdit}
          data-collab={`${record.id}:description`}
          value={record.description}
          onChange={(event) =>
            onUpdateRecord({ description: event.target.value })
          }
          placeholder="Explain the context and purpose of this sheet or data section."
          className="w-full resize-y rounded-md border border-brand-200 bg-card px-3 py-2 text-sm text-body focus:border-brand-500 focus:outline-none disabled:bg-subtle"
        />
      </label>
    </div>
  );
};
