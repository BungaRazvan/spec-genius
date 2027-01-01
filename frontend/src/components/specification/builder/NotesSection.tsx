import React from "react";

import type { ContractField } from "@/types/contract";

import { useIsClientEditing } from "./ClientEditingContext";

interface NotesSectionProps {
  field: ContractField;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
}

export const NotesSection = (props: NotesSectionProps) => {
  const { field, canEdit, onUpdateField } = props;
  const isClient = useIsClientEditing();

  return (
    <section aria-labelledby="inspector-notes-heading">
      <div className="mb-2">
        <h4
          id="inspector-notes-heading"
          className="text-xs font-bold uppercase tracking-wide text-soft"
        >
          Partner notes
        </h4>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Keep business context separate from implementation instructions.
        </p>
      </div>
      <label className="block text-xs font-semibold text-amber-900">
        Business meaning
        <textarea
          rows={3}
          disabled={!canEdit}
          data-collab={`${field.id}:business_note`}
          value={field.business_note}
          onChange={(event) =>
            onUpdateField({ business_note: event.target.value })
          }
          aria-label={`Business note for ${field.name}`}
          placeholder="What does this field represent?"
          className="mt-1 block w-full resize-y rounded-lg border border-amber-200 bg-card px-2.5 py-2 text-xs font-normal leading-relaxed text-body placeholder:text-faint"
        />
      </label>
      {!isClient && (
      <label className="mt-3 block text-xs font-semibold text-brand-900">
        Technical instructions
        <textarea
          rows={3}
          disabled={!canEdit}
          data-collab={`${field.id}:technical_note`}
          value={field.technical_note}
          onChange={(event) =>
            onUpdateField({ technical_note: event.target.value })
          }
          aria-label={`Technical note for ${field.name}`}
          placeholder="Accepted format, normalization, or edge cases."
          className="mt-1 block w-full resize-y rounded-lg border border-brand-200 bg-card px-2.5 py-2 text-xs font-normal leading-relaxed text-body placeholder:text-faint"
        />
      </label>
      )}
    </section>
  );
};
