import React from "react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import type { ContractField } from "@/types/contract";

import { useIsClientEditing } from "./ClientEditingContext";

interface HandlingSectionProps {
  field: ContractField;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
}

export const HandlingSection = (props: HandlingSectionProps) => {
  const { field, canEdit, onUpdateField } = props;
  const options = useAppSelector(selectWorkspaceOptions);
  const isClient = useIsClientEditing();

  return (
    <section aria-labelledby="inspector-handling-heading" className="mb-5">
      <h4
        id="inspector-handling-heading"
        className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600"
      >
        Data handling
      </h4>
      {!isClient && (
      <label className="block text-xs font-semibold text-slate-700">
        Sensitivity
        <select
          aria-label={`Sensitivity for ${field.name}`}
          disabled={!canEdit}
          value={field.sensitivity}
          onChange={(event) =>
            onUpdateField({
              sensitivity: event.target.value as ContractField["sensitivity"],
            })
          }
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
        >
          {options?.sensitivities.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      )}
      <label className="mt-3 block text-xs font-semibold text-slate-700">
        Example value
        <input
          type="text"
          disabled={!canEdit}
          value={
            field.sample_config.value == null
              ? ""
              : String(field.sample_config.value)
          }
          onChange={(event) =>
            onUpdateField({
              sample_config: {
                ...field.sample_config,
                value: event.target.value,
              },
            })
          }
          data-collab={`${field.id}:sample_config:inspector`}
          aria-label={`Example value for ${field.name}`}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-normal"
        />
      </label>
    </section>
  );
};
