import React, { useState } from "react";
import { useAppSelector } from "../../lib/hooks";
import { selectWorkspaceOptions } from "../../store/auth/selectors";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  ContractField,
  ContractRecord,
  FieldSensitivity,
  FieldType,
} from "../../types/contract";

interface SortableFieldRowProps {
  field: ContractField;
  position: number;
  canEdit: boolean;
  onChange: (patch: Partial<ContractField>) => void;
  onDelete: () => void;
}

interface SpecificationFieldTableProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
  onAddField: () => void;
  onReorderFields: (orderedFieldIds: string[]) => void;
}

const getExcelColumnLabel = (index: number): string => {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
};

const SortableFieldRow: React.FC<SortableFieldRowProps> = ({
  field,
  position,
  canEdit,
  onChange,
  onDelete,
}) => {
  const options = useAppSelector(selectWorkspaceOptions);
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: field.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const excelColumn = getExcelColumnLabel(position);

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-slate-100 ${
        "hover:bg-slate-50"
      } ${field.is_deprecated ? "opacity-55" : ""}`}
    >
      <td className="whitespace-nowrap py-2.5 pl-3 pr-2">
        <div className="flex items-center gap-1">
          {canEdit && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              title="Drag to reorder"
              className="cursor-grab text-slate-300 hover:text-slate-600"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
            {position + 1} · {excelColumn}
          </span>
        </div>
      </td>

      <td className="min-w-[180px] px-3 py-2.5">
        <div className="space-y-0.5">
          <input
            type="text"
            disabled={!canEdit}
            value={field.name}
            onChange={(event) => onChange({ name: event.target.value })}
            className="w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 focus:border-slate-300 focus:bg-white focus:outline-none"
          />
        </div>
      </td>

      <td className="min-w-[130px] px-3 py-2.5">
        <div className="space-y-1">
          <select
            disabled={!canEdit}
            value={field.field_type}
            onChange={(event) =>
              onChange({ field_type: event.target.value as FieldType })
            }
            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
          >
            {options?.field_types.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {(field.field_type === "date" || field.field_type === "datetime") && (
            <input
              type="text"
              disabled={!canEdit}
              value={field.validation_rules.format ?? ""}
              onChange={(event) =>
                onChange({
                  validation_rules: {
                    ...field.validation_rules,
                    format: event.target.value || undefined,
                  },
                })
              }
              placeholder={
                field.field_type === "date"
                  ? "YYYY-MM-DD"
                  : "YYYY-MM-DDTHH:mm:ssZ"
              }
              aria-label={`${field.field_type} format for ${field.name}`}
              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono text-[10px] text-slate-600"
            />
          )}
        </div>
      </td>

      <td className="px-3 py-2.5 text-center">
        <label className="inline-flex cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={field.required}
            onChange={(event) => onChange({ required: event.target.checked })}
            className="peer sr-only"
          />
          <span
            className={`relative h-4 w-7 rounded-full transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500 ${
              field.required ? "bg-indigo-600" : "bg-slate-200"
            }`}
          />
        </label>
      </td>

      <td className="px-3 py-2.5 text-center">
        <label className="inline-flex cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={field.nullable}
            onChange={(event) => onChange({ nullable: event.target.checked })}
            aria-label={`Empty values allowed for ${field.name}`}
            className="peer sr-only"
          />
          <span
            className={`relative h-4 w-7 rounded-full transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500 ${
              field.nullable ? "bg-indigo-600" : "bg-slate-200"
            }`}
          />
        </label>
      </td>

      <td className="min-w-[240px] px-3 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <select
            aria-label={`Sensitivity for ${field.name}`}
            disabled={!canEdit}
            value={field.sensitivity}
            onChange={(event) =>
              onChange({
                sensitivity: event.target.value as FieldSensitivity,
              })
            }
            className={`rounded border px-1.5 py-1 text-[10px] font-semibold uppercase ${
              field.sensitivity === "phi"
                ? "border-red-200 bg-red-50 text-red-700"
                : field.sensitivity === "pii"
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : field.sensitivity === "financial"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
            }`}
          >
            {options?.sensitivities.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {field.validation_rules.pattern && (
            <span className="max-w-[120px] truncate rounded border border-slate-200 bg-slate-50 px-1.5 py-1 font-mono text-[10px] text-slate-600">
              Regex: {field.validation_rules.pattern}
            </span>
          )}
          {!!field.validation_rules.allowed_values?.length && (
            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] text-slate-600">
              {field.validation_rules.allowed_values.length} allowed values
            </span>
          )}
          {field.field_type === "enum" && (
            <input
              type="text"
              disabled={!canEdit}
              value={field.validation_rules.allowed_values?.join(", ") ?? ""}
              onChange={(event) =>
                onChange({
                  validation_rules: {
                    ...field.validation_rules,
                    allowed_values: event.target.value
                      .split(",")
                      .map((value) => value.trim())
                      .filter(Boolean),
                  },
                })
              }
              placeholder="Values: pending, active"
              aria-label={`Allowed values for ${field.name}`}
              className="w-full rounded border border-slate-200 px-2 py-1 text-[10px] text-slate-600"
            />
          )}
          {field.business_note && (
            <span className="rounded border border-indigo-100 bg-indigo-50 px-1.5 py-1 text-[10px] font-medium text-indigo-700">
              Context
            </span>
          )}
          {field.technical_note && (
            <span className="rounded border border-sky-100 bg-sky-50 px-1.5 py-1 text-[10px] font-medium text-sky-700">
              Technical
            </span>
          )}
        </div>
      </td>

      <td className="min-w-[150px] px-3 py-2.5">
        <input
          type="text"
          disabled={!canEdit}
          value={
            field.sample_config.value == null
              ? ""
              : String(field.sample_config.value)
          }
          onChange={(event) =>
            onChange({
              sample_config: {
                ...field.sample_config,
                value: event.target.value,
              },
            })
          }
          placeholder="Example value"
          aria-label={`Example value for ${field.name}`}
          className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs text-slate-700 placeholder:text-slate-400"
        />
      </td>

      <td className="min-w-[150px] py-2.5 pl-2 pr-3 text-right">
        <div className="inline-flex items-center justify-end gap-1">
          {canEdit && (
            <button
              type="button"
              title="Remove field"
              onClick={onDelete}
              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};

export const SpecificationFieldTable: React.FC<
  SpecificationFieldTableProps
> = ({
  record,
  canEdit,
  onUpdateField,
  onDeleteField,
  onAddField,
  onReorderFields,
}) => {
  const options = useAppSelector(selectWorkspaceOptions);
  const [fieldSearch, setFieldSearch] = useState("");
  const [fieldTypeFilter, setFieldTypeFilter] = useState<FieldType | "all">(
    "all",
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const visibleFields = record.fields.filter((field) => {
    const matchesSearch = field.name
      .toLowerCase()
      .includes(fieldSearch.trim().toLowerCase());
    const matchesType =
      fieldTypeFilter === "all" || field.field_type === fieldTypeFilter;
    return matchesSearch && matchesType;
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!canEdit || !over || active.id === over.id) return;
    const fieldIds = record.fields.map((field) => field.id);
    const oldIndex = fieldIds.indexOf(String(active.id));
    const newIndex = fieldIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    const reorderedIds = [...fieldIds];
    reorderedIds.splice(newIndex, 0, reorderedIds.splice(oldIndex, 1)[0]);
    onReorderFields(reorderedIds);
  };

  return (
    <>
      <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative w-full max-w-xs">
            <label htmlFor="specification-field-search" className="sr-only">
              Filter fields
            </label>
            <input
              id="specification-field-search"
              type="search"
              value={fieldSearch}
              onChange={(event) => setFieldSearch(event.target.value)}
              placeholder="Filter fields..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-3 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter fields by type"
            value={fieldTypeFilter}
            onChange={(event) =>
              setFieldTypeFilter(event.target.value as FieldType | "all")
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Types</option>
            {options?.field_types.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onAddField}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Add Field
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-24 py-2.5 pl-3 pr-2">Pos / Col</th>
                  <th className="min-w-[180px] px-3 py-2.5">Field</th>
                  <th className="min-w-[130px] px-3 py-2.5">Type</th>
                  <th
                    className="w-20 px-3 py-2.5 text-center"
                    title="The field must have a value"
                  >
                    Value required
                  </th>
                  <th
                    className="w-20 px-3 py-2.5 text-center"
                    title="The field may be explicitly empty"
                  >
                    Empty allowed
                  </th>
                  <th className="min-w-[240px] px-3 py-2.5">
                    Rules, Notes &amp; Review
                  </th>
                  <th className="min-w-[150px] px-3 py-2.5">Example</th>
                  <th className="w-16 py-2.5 pl-2 pr-3 text-right" />
                </tr>
              </thead>
              <SortableContext
                items={visibleFields.map((field) => field.id)}
                strategy={verticalListSortingStrategy}
              >
                <tbody>
                  {visibleFields.map((field) => (
                    <SortableFieldRow
                      key={field.id}
                      field={field}
                      position={record.fields.indexOf(field)}
                      canEdit={canEdit}
                      onChange={(patch) => onUpdateField(field.id, patch)}
                      onDelete={() => onDeleteField(field.id)}
                    />
                  ))}
                </tbody>
              </SortableContext>
            </table>
          </div>
        </DndContext>

        {canEdit && (
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
            <button
              type="button"
              onClick={onAddField}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Add another field row
            </button>
          </div>
        )}
      </div>
    </>
  );
};
