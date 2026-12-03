import { getExcelColumnLabel, type DemoField, type DemoTab } from './demoTypes';
import type { FieldSensitivity } from '../../types/contract';
import { X } from 'lucide-react';

type VisualSpecFieldInspectorProps = {
  selectedField: DemoField;
  selectedPosition: number;
  onUpdateField: (patch: Partial<DemoField>) => void;
  setActiveDemoTab: (tab: DemoTab) => void;
  getTypeBadgeStyle: (type: string) => string;
  onClose: () => void;
};

const SENSITIVITIES: FieldSensitivity[] = [
  'none',
  'pii',
  'phi',
  'financial',
];

export default function VisualSpecFieldInspector({
  selectedField,
  selectedPosition,
  onUpdateField,
  setActiveDemoTab,
  getTypeBadgeStyle,
  onClose,
}: VisualSpecFieldInspectorProps) {
  return (
    <aside
      id="demo-field-inspector"
      aria-label="Selected field details"
      className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto lg:col-span-4 xl:col-span-3 2xl:col-span-2 p-5 bg-slate-50/90"
    >
      <div className="pb-3 mb-4 border-b border-slate-200">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
              Selected field · Column {getExcelColumnLabel(selectedPosition)}
            </span>
            <h3 className="font-mono font-bold text-base text-slate-950 break-all">
              {selectedField.name}
            </h3>
          </div>
          <span
            className={`shrink-0 px-2 py-0.5 rounded text-xs font-mono font-semibold border ${getTypeBadgeStyle(
              selectedField.type,
            )}`}
          >
            {selectedField.type}
          </span>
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
        <p className="mt-2 text-[11px] text-slate-500">
          Changes appear in the partner spec as you type.
        </p>
      </div>

      <section aria-labelledby="field-settings-heading" className="mb-5">
        <h4
          id="field-settings-heading"
          className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600"
        >
          Data handling
        </h4>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Required and nullable are separate: required means the column must be
          present; nullable allows blank values in its rows.
        </p>
        <label className="mt-3 block text-xs font-semibold text-slate-700">
          Data sensitivity
          <select
            value={selectedField.sensitivity}
            onChange={(event) =>
              onUpdateField({
                sensitivity: event.target.value as FieldSensitivity,
              })
            }
            aria-label={`Sensitivity for ${selectedField.name}`}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-normal text-slate-700"
          >
            {SENSITIVITIES.map((sensitivity) => (
              <option key={sensitivity} value={sensitivity}>
                {sensitivity === 'none' ? 'Not sensitive' : sensitivity.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section aria-labelledby="partner-notes-heading" className="mb-5">
        <div className="mb-2">
          <h4
            id="partner-notes-heading"
            className="text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            Partner notes
          </h4>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Explain what the field means and how to send it.
          </p>
        </div>

        <label className="block text-xs font-semibold text-amber-900">
          Business meaning
          <textarea
            rows={3}
            value={selectedField.bizNote}
            aria-label={`Business note for ${selectedField.name}`}
            placeholder="What does this field represent to the business?"
            onChange={(event) => onUpdateField({ bizNote: event.target.value })}
            className="mt-1 block w-full resize-y rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs font-normal leading-relaxed text-slate-700 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
          />
        </label>
        <p className="mt-1 mb-3 text-[10px] leading-relaxed text-slate-500">
          Who uses this value, and what does it mean?
        </p>

        <label className="block text-xs font-semibold text-indigo-900">
          Technical instructions
          <textarea
            rows={3}
            value={selectedField.techNote}
            aria-label={`Technical note for ${selectedField.name}`}
            placeholder="Format, normalization, or edge cases."
            onChange={(event) => onUpdateField({ techNote: event.target.value })}
            className="mt-1 block w-full resize-y rounded-lg border border-indigo-200 bg-white px-2.5 py-2 text-xs font-normal leading-relaxed text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </label>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
          Include accepted formats, normalization, and edge cases.
        </p>
      </section>

      <label
        className="block text-xs font-semibold text-slate-700"
        htmlFor="demo-example-value"
      >
        Example value
        <input
          id="demo-example-value"
          type="text"
          value={selectedField.sampleValue}
          aria-label={`Example value for ${selectedField.name}`}
          onChange={(event) =>
            onUpdateField({ sampleValue: event.target.value })
          }
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-normal"
        />
      </label>

      <div className="mt-5 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          JSON path:{' '}
          <code className="font-mono text-slate-800 font-semibold">
            $.claims[].{selectedField.name}
          </code>
        </span>
        <button
          type="button"
          onClick={() => setActiveDemoTab('validator')}
          className="text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer"
        >
          Open validator
        </button>
      </div>
    </aside>
  );
}
