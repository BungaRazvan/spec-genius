import React from "react";
import { ChevronDown, ChevronUp, StickyNote } from "lucide-react";

import { useIsClientEditing } from "@/components/specification/builder/ClientEditingContext";
import type { ContractField } from "@/types/contract";

import { NoteEditor } from "./NoteEditor";

export const NotesToggle = ({
  field,
  open,
  onToggle,
}: {
  field: ContractField;
  open: boolean;
  onToggle: () => void;
}) => {
  const isClient = useIsClientEditing();
  const count = [
    field.business_note,
    isClient ? "" : field.technical_note,
  ].filter((note) => note?.trim()).length;
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Notes for ${field.name}`}
      title={field.business_note || undefined}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${
        count
          ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
          : "text-faint hover:bg-muted hover:text-body"
      }`}
    >
      <StickyNote className="h-3 w-3" />
      {count === 0 ? "Add note" : count === 1 ? "1 note" : "2 notes"}
      <Chevron className="h-3 w-3" />
    </button>
  );
};

interface FieldNotesRowProps {
  field: ContractField;
  columns: number;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
  onClose: () => void;
}

// The table row that opens under a field's own.
export const FieldNotesRow = (props: FieldNotesRowProps) => {
  const { field, columns, canEdit, onUpdateField, onClose } = props;
  const isClient = useIsClientEditing();

  return (
    <tr
      data-collab-row={`notes:${field.id}`}
      className="border-b border-line-faint bg-subtle"
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <td colSpan={columns} className="px-4 py-3">
        <div
          className={`grid max-w-5xl gap-3 ${isClient ? "" : "lg:grid-cols-2"}`}
        >
          <NoteEditor
            title="Business meaning"
            audience="Clients see this"
            label={`Business note for ${field.name}`}
            placeholder="What does this field represent?"
            value={field.business_note}
            canEdit={canEdit}
            collabKey={`${field.id}:business_note`}
            onChange={(business_note) => onUpdateField({ business_note })}
          />
          {!isClient && (
            <NoteEditor
              title="Technical instructions"
              audience="Team only"
              label={`Technical note for ${field.name}`}
              placeholder="Accepted format, normalization, or edge cases."
              value={field.technical_note}
              canEdit={canEdit}
              collabKey={`${field.id}:technical_note`}
              onChange={(technical_note) => onUpdateField({ technical_note })}
            />
          )}
        </div>
      </td>
    </tr>
  );
};
