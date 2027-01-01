import React, { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import type { ContractRecord } from "@/types/contract";

const RenameInput = ({
  initialName,
  onDone,
}: {
  initialName: string;
  onDone: (name: string) => void;
}) => {
  const [draft, setDraft] = useState(initialName);

  return (
    <input
      autoFocus
      aria-label="Rename sheet"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => onDone(draft)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      className="w-28 rounded border border-brand-300 bg-card px-2 py-1 text-xs focus:outline-none"
    />
  );
};

interface RecordTabProps {
  record: ContractRecord;
  isActive: boolean;
  isRenaming: boolean;
  canManage: boolean;
  canRemove: boolean;
  onSelect: () => void;
  onStartRename: () => void;
  onRename: (name: string) => void;
  onRemove: () => void;
}

export const RecordTab = (props: RecordTabProps) => {
  const { record, isActive, isRenaming, canManage, canRemove } = props;
  const { onSelect, onStartRename, onRename, onRemove } = props;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-md border px-1 py-0.5 ${
        isActive
          ? "border-brand-200 bg-brand-50"
          : "border-transparent bg-muted"
      }`}
    >
      {isRenaming ? (
        <RenameInput initialName={record.name} onDone={onRename} />
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={`rounded px-2 py-1 text-xs font-medium ${
            isActive ? "text-brand-800" : "text-soft hover:text-foreground"
          }`}
        >
          {record.name} ({record.fields.length})
        </button>
      )}

      {canManage && (
        <>
          <button
            type="button"
            aria-label={`Rename ${record.name}`}
            title={`Rename ${record.name}`}
            onClick={onStartRename}
            className="rounded p-1 text-muted-foreground hover:bg-card hover:text-brand-700"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${record.name}`}
            title={`Remove ${record.name}`}
            disabled={!canRemove}
            onClick={onRemove}
            className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </>
      )}
    </div>
  );
};
