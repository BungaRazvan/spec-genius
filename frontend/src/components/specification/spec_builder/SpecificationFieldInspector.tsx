import React from "react";
import { X } from "lucide-react";
import { useAppSelector } from "../../../lib/hooks";
import { selectWorkspaceOptions } from "../../../store/auth/selectors";
import type {
  ContractField,
  ValidationRules,
} from "../../../types/contract";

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
  const options = useAppSelector(selectWorkspaceOptions);
  const rules = field.validation_rules;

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
    <aside
      id="specification-field-inspector"
      aria-label="Selected field details"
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
              disabled={!canEdit}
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
                value={rules.min ?? ""}
                onChange={(event) =>
                  updateNumericRule("min", event.target.value)
                }
                aria-label={`Minimum value for ${field.name}`}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Maximum
              <input
                type="number"
                disabled={!canEdit}
                value={rules.max ?? ""}
                onChange={(event) =>
                  updateNumericRule("max", event.target.value)
                }
                aria-label={`Maximum value for ${field.name}`}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal"
              />
            </label>
          </div>
        )}
      </section>

      <section aria-labelledby="inspector-handling-heading" className="mb-5">
        <h4
          id="inspector-handling-heading"
          className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600"
        >
          Data handling
        </h4>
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
            aria-label={`Example value for ${field.name}`}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-normal"
          />
        </label>
      </section>

      <section aria-labelledby="inspector-notes-heading">
        <div className="mb-2">
          <h4
            id="inspector-notes-heading"
            className="text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            Partner notes
          </h4>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Keep business context separate from implementation instructions.
          </p>
        </div>
        <label className="block text-xs font-semibold text-amber-900">
          Business meaning
          <textarea
            rows={3}
            disabled={!canEdit}
            value={field.business_note}
            onChange={(event) =>
              onUpdateField({ business_note: event.target.value })
            }
            aria-label={`Business note for ${field.name}`}
            placeholder="What does this field represent?"
            className="mt-1 block w-full resize-y rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs font-normal leading-relaxed text-slate-700 placeholder:text-slate-400"
          />
        </label>
        <label className="mt-3 block text-xs font-semibold text-indigo-900">
          Technical instructions
          <textarea
            rows={3}
            disabled={!canEdit}
            value={field.technical_note}
            onChange={(event) =>
              onUpdateField({ technical_note: event.target.value })
            }
            aria-label={`Technical note for ${field.name}`}
            placeholder="Accepted format, normalization, or edge cases."
            className="mt-1 block w-full resize-y rounded-lg border border-indigo-200 bg-white px-2.5 py-2 text-xs font-normal leading-relaxed text-slate-700 placeholder:text-slate-400"
          />
        </label>
      </section>
    </aside>
  );
};
