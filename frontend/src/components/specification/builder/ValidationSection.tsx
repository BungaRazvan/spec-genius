import React from "react";

import type { ContractField, ValidationRules } from "@/types/contract";

import { useIsLiveClient } from "./ClientEditingContext";

interface ValidationSectionProps {
  field: ContractField;
  canEdit: boolean;
  onUpdateField: (patch: Partial<ContractField>) => void;
}

export const ValidationSection = (props: ValidationSectionProps) => {
  const { field, canEdit, onUpdateField } = props;
  const rules = field.validation_rules;
  const patternsLocked = useIsLiveClient();

  const updateRules = (patch: Partial<ValidationRules>) => {
    onUpdateField({
      validation_rules: {
        ...rules,
        ...patch,
      },
    });
  };

  const updateNumericRule = (key: "min" | "max", value: string) => {
    const nextRules = { ...rules };
    if (value === "") {
      delete nextRules[key];
    } else {
      const number = Number(value);
      if (!Number.isFinite(number)) return;
      nextRules[key] = number;
    }
    onUpdateField({ validation_rules: nextRules });
  };

  const updatePattern = (value: string) => {
    const nextRules = { ...rules };
    if (value) {
      nextRules.pattern = value;
    } else {
      delete nextRules.pattern;
    }
    onUpdateField({ validation_rules: nextRules });
  };

  return (
    <section aria-labelledby="inspector-validation-heading" className="mb-5">
      <h4
        id="inspector-validation-heading"
        className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600"
      >
        Validation
      </h4>

      {(field.field_type === "date" || field.field_type === "datetime") && (
        <label className="mb-3 block text-xs font-semibold text-slate-700">
          Expected format
          <input
            type="text"
            disabled={!canEdit}
            data-collab={`${field.id}:validation_rules:format`}
            value={rules.format ?? ""}
            onChange={(event) =>
              updateRules({ format: event.target.value || null })
            }
            placeholder={
              field.field_type === "date"
                ? "YYYY-MM-DD"
                : "YYYY-MM-DDTHH:mm:ssZ"
            }
            aria-label={`Date format for ${field.name}`}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-normal"
          />
        </label>
      )}

      {field.field_type === "enum" ? (
        <label className="mb-3 block text-xs font-semibold text-slate-700">
          Allowed values
          <input
            type="text"
            disabled={!canEdit}
            data-collab={`${field.id}:validation_rules:allowed`}
            value={rules.allowed_values?.join(", ") ?? ""}
            onChange={(event) =>
              updateRules({
                allowed_values: event.target.value
                  .split(",")
                  .map((value) => value.trim())
                  .filter(Boolean),
              })
            }
            placeholder="pending, approved, denied"
            aria-label={`Allowed values for ${field.name}`}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
          />
        </label>
      ) : (
        <label className="mb-3 block text-xs font-semibold text-slate-700">
          Pattern
          <input
            type="text"
            disabled={!canEdit || patternsLocked}
            title={patternsLocked ? "Only the team can change patterns" : ""}
            data-collab={`${field.id}:validation_rules:pattern`}
            value={rules.pattern ?? ""}
            onChange={(event) => updatePattern(event.target.value)}
            placeholder="Optional regular expression"
            aria-label={`Validation pattern for ${field.name}`}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-normal"
          />
        </label>
      )}

      {(field.field_type === "integer" || field.field_type === "decimal") && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-semibold text-slate-700">
            Minimum
            <input
              type="number"
              disabled={!canEdit}
              data-collab={`${field.id}:validation_rules:min`}
              value={rules.min ?? ""}
              onChange={(event) => updateNumericRule("min", event.target.value)}
              aria-label={`Minimum value for ${field.name}`}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Maximum
            <input
              type="number"
              disabled={!canEdit}
              data-collab={`${field.id}:validation_rules:max`}
              value={rules.max ?? ""}
              onChange={(event) => updateNumericRule("max", event.target.value)}
              aria-label={`Maximum value for ${field.name}`}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
            />
          </label>
        </div>
      )}
    </section>
  );
};
