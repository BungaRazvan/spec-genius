import React, { useState } from "react";
import { Trash2 } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import { FieldCommentCount } from "@/components/review/FieldComments";
import {
  FieldNotesRow,
  NotesToggle,
} from "@/components/specification/notes/FieldNotes";
import type { ContractField, FieldType } from "@/types/contract";

import { fieldPath, pathDepth } from "./jsonSchema";

interface JsonPropertyRowProps {
  field: ContractField;
  isArray: boolean;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
  onToggleArray: (isArray: boolean) => void;
  onDelete: () => void;
}

export const JsonPropertyRow = (props: JsonPropertyRowProps) => {
  const { field, isArray, canEdit, onUpdateField, onToggleArray, onDelete } =
    props;
  const options = useAppSelector(selectWorkspaceOptions);
  const [notesOpen, setNotesOpen] = useState(false);

  return (
    <>
    <tr
      data-collab-row={field.id}
      className="border-b border-line-faint last:border-0"
    >
      <td className="px-3 py-2">
        <input
          disabled={!canEdit}
          data-collab={`${field.id}:target_name`}
          value={fieldPath(field)}
          onChange={(event) =>
            onUpdateField({
              target_name: event.target.value,
              name: event.target.value.split(".").pop() || field.name,
            })
          }
          style={{ paddingLeft: `${pathDepth(field) * 14 + 6}px` }}
          className="w-full rounded border border-transparent bg-subtle py-1 font-mono text-xs focus:border-violet-300 focus:bg-card focus:outline-none"
          placeholder="customer.address.city"
        />
        <FieldCommentCount field={field} />
      </td>
      <td className="px-3 py-2">
        <select
          disabled={!canEdit}
          value={field.field_type}
          onChange={(event) =>
            onUpdateField({
              field_type: event.target.value as FieldType,
            })
          }
          className="rounded border border-border bg-card px-2 py-1"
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
            onUpdateField({
              required: event.target.checked,
            })
          }
        />
      </td>
      <td className="px-3 py-2 text-center">
        <input
          type="checkbox"
          disabled={!canEdit}
          checked={isArray}
          aria-label={`Array property ${field.name}`}
          onChange={(event) => onToggleArray(event.target.checked)}
        />
      </td>
      <td className="px-3 py-2">
        <NotesToggle
          field={field}
          open={notesOpen}
          onToggle={() => setNotesOpen((open) => !open)}
        />
      </td>
      <td className="px-3 py-2 text-right">
        <button
          type="button"
          disabled={!canEdit}
          aria-label={`Delete ${field.name}`}
          onClick={onDelete}
          className="rounded p-1.5 text-faint hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
      {notesOpen && (
        <FieldNotesRow
          field={field}
          columns={6}
          canEdit={canEdit}
          onUpdateField={onUpdateField}
          onClose={() => setNotesOpen(false)}
        />
      )}
    </>
  );
};
