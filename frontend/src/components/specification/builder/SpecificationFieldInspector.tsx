import React from "react";
import { X } from "lucide-react";

import type { ContractField } from "@/types/contract";

import { HandlingSection } from "./HandlingSection";
import { NotesSection } from "./NotesSection";
import { ValidationSection } from "./ValidationSection";

interface SpecificationFieldInspectorProps {
  field: ContractField;
  columnLabel: string;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
  onClose: () => void;
}

export const SpecificationFieldInspector: React.FC<
  SpecificationFieldInspectorProps
> = ({ field, columnLabel, canEdit, onUpdateField, onClose }) => {
  const sectionProps = { field, canEdit, onUpdateField };

  return (
    <aside
      id="specification-field-inspector"
      aria-label="Selected field details"
      data-collab-row={`inspector:${field.id}`}
      className="rounded-xl border border-slate-200 bg-slate-50/80 p-4"
    >
      <div className="mb-4 border-b border-slate-200 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              Selected field · Column {columnLabel}
            </p>
            <h3 className="mt-1 break-all font-mono text-sm font-bold text-slate-950">
              {field.name}
            </h3>
            <span className="mt-1 inline-block rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
              {field.field_type}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close field details"
            title="Hide field details"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Edits apply to this draft. Business notes explain the field; technical
          notes describe how to format and process it.
        </p>
      </div>

      <ValidationSection {...sectionProps} />
      <HandlingSection {...sectionProps} />
      <NotesSection {...sectionProps} />
    </aside>
  );
};
