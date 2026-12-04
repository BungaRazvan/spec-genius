import React, { useState } from "react";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { FileCode2, Plus } from "lucide-react";
import type { FieldType } from "../../types/contract";
import { getExcelColumnLabel, type DemoField, type DemoTab } from "./demoTypes";
import VisualSpecFieldInspector from "./VisualSpecFieldInspector";
import VisualSpecFieldRow from "./VisualSpecFieldRow";

type VisualSpecBuilderProps = {
  fields: DemoField[];
  selectedField: DemoField;
  selectedFieldId: string;
  setSelectedFieldId: (id: string) => void;
  onUpdateField: (id: string, patch: Partial<DemoField>) => void;
  onAddField: () => void;
  onDeleteField: (id: string) => void;
  onReorderFields: (orderedFieldIds: string[]) => void;
  setActiveDemoTab: (tab: DemoTab) => void;
  getTypeBadgeStyle: (type: string) => string;
};

const FIELD_TYPES: FieldType[] = [
  "string",
  "integer",
  "decimal",
  "date",
  "datetime",
  "boolean",
  "enum",
];

export default function VisualSpecBuilder({
  fields,
  selectedField,
  selectedFieldId,
  setSelectedFieldId,
  onUpdateField,
  onAddField,
  onDeleteField,
  onReorderFields,
  setActiveDemoTab,
  getTypeBadgeStyle,
}: VisualSpecBuilderProps) {
  const [fieldSearch, setFieldSearch] = useState("");
  const [fieldTypeFilter, setFieldTypeFilter] = useState<FieldType | "all">(
    "all",
  );
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const visibleFields = fields.filter((field) => {
    const matchesSearch = field.name
      .toLowerCase()
      .includes(fieldSearch.trim().toLowerCase());
    const matchesType =
      fieldTypeFilter === "all" || field.type === fieldTypeFilter;
    return matchesSearch && matchesType;
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fieldIds = fields.map((field) => field.id);
    const oldIndex = fieldIds.indexOf(String(active.id));
    const newIndex = fieldIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedIds = [...fieldIds];
    reorderedIds.splice(newIndex, 0, reorderedIds.splice(oldIndex, 1)[0]);
    onReorderFields(reorderedIds);
  };

  const selectedPosition = fields.findIndex(
    (field) => field.id === selectedField.id,
  );

  return (
    <div className="bg-slate-50/70">
      <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
            <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
            Filename Pattern:
          </span>
          <code className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-indigo-700 font-medium">
            {"{client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv"}
          </code>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <span>Example output:</span>
          <code className="font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
            ACME_CLAIMS_20261128_001.csv
          </code>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12">
        <div
          className={`min-w-0 bg-white lg:border-r border-slate-200 overflow-x-auto ${
            isInspectorOpen
              ? "lg:col-span-8 xl:col-span-9 2xl:col-span-10"
              : "lg:col-span-12"
          }`}
        >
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
                value={fieldSearch}
                onChange={(event) => setFieldSearch(event.target.value)}
                placeholder="Filter fields..."
                className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <select
                aria-label="Filter fields by type"
                value={fieldTypeFilter}
                onChange={(event) =>
                  setFieldTypeFilter(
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
                onClick={() => setIsInspectorOpen((open) => !open)}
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

          <div className="px-4 sm:px-6 py-2 border-b border-slate-100 text-[11px] text-slate-500">
            {visibleFields.length} of {fields.length} fields shown
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={visibleFields.map((field) => field.id)}
              strategy={verticalListSortingStrategy}
            >
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pl-3 pr-2">Position</th>
                    <th className="py-2.5 px-3">Field</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th
                      className="py-2.5 px-3 text-center"
                      title="The column must be present in the incoming file."
                    >
                      Required
                    </th>
                    <th
                      className="py-2.5 px-3 text-center"
                      title="When enabled, rows may contain a blank value in this column."
                    >
                      Nullable
                    </th>
                    <th className="py-2.5 px-3">Validation Rule</th>
                    <th className="py-2.5 pl-2 pr-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleFields.length > 0 ? (
                    visibleFields.map((field, position) => (
                      <VisualSpecFieldRow
                        key={field.id}
                        field={field}
                        position={position}
                        isSelected={field.id === selectedFieldId}
                        canDelete={fields.length > 1}
                        onSelect={() => setSelectedFieldId(field.id)}
                        onUpdate={(patch) => onUpdateField(field.id, patch)}
                        onDelete={() => onDeleteField(field.id)}
                      />
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No fields match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </SortableContext>
          </DndContext>
        </div>

        {isInspectorOpen && (
          <VisualSpecFieldInspector
            selectedField={selectedField}
            selectedPosition={selectedPosition}
            onUpdateField={(patch) => onUpdateField(selectedField.id, patch)}
            setActiveDemoTab={setActiveDemoTab}
            getTypeBadgeStyle={getTypeBadgeStyle}
            onClose={() => setIsInspectorOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
