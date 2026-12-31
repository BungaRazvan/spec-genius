import { Plus } from "lucide-react";

import type { FieldType } from "../../types/contract";

const FIELD_TYPES: FieldType[] = [
  "string",
  "integer",
  "decimal",
  "date",
  "datetime",
  "boolean",
  "enum",
];

type DemoFieldToolbarProps = {
  search: string;
  onSearchChange: (search: string) => void;
  typeFilter: FieldType | "all";
  onTypeFilterChange: (type: FieldType | "all") => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  onAddField: () => void;
};

export default function DemoFieldToolbar({
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  isInspectorOpen,
  onToggleInspector,
  onAddField,
}: DemoFieldToolbarProps) {
  return (
    <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-semibold text-xs border border-indigo-200/70">
          Sheet 1: Claims_Header
        </span>
        <span className="text-xs text-slate-400 hidden sm:inline">
          Edit rules in the table; select a field for notes and examples
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="demo-field-search">
          Filter fields
        </label>
        <input
          id="demo-field-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Filter fields..."
          className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
        />
        <select
          aria-label="Filter fields by type"
          value={typeFilter}
          onChange={(event) =>
            onTypeFilterChange(
              event.target.value === "all"
                ? "all"
                : (event.target.value as FieldType),
            )
          }
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
        >
          <option value="all">All Types</option>
          {FIELD_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-controls="demo-field-inspector"
          aria-expanded={isInspectorOpen}
          onClick={onToggleInspector}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          {isInspectorOpen ? "Hide details" : "Show details"}
        </button>
        <button
          type="button"
          onClick={onAddField}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Field
        </button>
      </div>
    </div>
  );
}
