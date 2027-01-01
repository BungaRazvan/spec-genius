import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, SlidersIcon, Trash2 } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import { FieldCommentCount } from "@/components/review/FieldComments";
import type { ContractField, FieldType } from "@/types/contract";

import { FlagToggle } from "./FlagToggle";
import { getExcelColumnLabel, getValidationSummary } from "./fieldUtils";

interface SortableFieldRowProps {
  field: ContractField;
  position: number;
  canEdit: boolean;
  isSelected: boolean;
  onChange: (patch: Partial<ContractField>) => void;
  onDelete: () => void;
  onSelect: () => void;
  onInspect: () => void;
}

export const SortableFieldRow = (props: SortableFieldRowProps) => {
  const {
    field,
    position,
    canEdit,
    isSelected,
    onChange,
    onDelete,
    onSelect,
    onInspect,
  } = props;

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
      data-collab-row={field.id}
      style={style}
      onClick={onSelect}
      className={`border-b border-slate-100 transition-colors ${
        isSelected ? "bg-indigo-50/70" : "hover:bg-slate-50"
      } ${field.is_deprecated ? "opacity-55" : ""}`}
    >
      <td className="whitespace-nowrap py-2.5 pl-3 pr-2">
        <div className="flex items-center gap-1">
          {canEdit && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              onClick={(event) => event.stopPropagation()}
              aria-label={`Reorder ${field.name}`}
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
            data-collab={`${field.id}:name`}
            value={field.name}
            onChange={(event) => onChange({ name: event.target.value })}
            className="w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 focus:border-slate-300 focus:bg-white focus:outline-none"
          />
          <FieldCommentCount field={field} />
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
        </div>
      </td>

      <td className="px-3 py-2.5 text-center">
        <FlagToggle
          label={`Required for ${field.name}`}
          hint="The column must be present in the incoming file."
          checked={field.required}
          disabled={!canEdit}
          onChange={(required) => onChange({ required })}
        />
      </td>

      <td className="px-3 py-2.5 text-center">
        <FlagToggle
          label={`Nullable for ${field.name}`}
          hint="When enabled, rows may contain a blank value in this column."
          checked={field.nullable}
          disabled={!canEdit}
          onChange={(nullable) => onChange({ nullable })}
        />
      </td>

      <td className="min-w-[180px] max-w-[260px] px-3 py-2.5">
        <span
          title={getValidationSummary(field)}
          className="block truncate font-mono text-[11px] text-slate-600"
        >
          {getValidationSummary(field)}
        </span>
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
          data-collab={`${field.id}:sample_config`}
          placeholder="Example value"
          aria-label={`Example value for ${field.name}`}
          className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs text-slate-700 placeholder:text-slate-400"
        />
      </td>

      <td className="min-w-[150px] py-2.5 pl-2 pr-3 text-right">
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            title="Inspect field details"
            aria-label={`Inspect ${field.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onInspect();
            }}
            className="rounded p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
          >
            <SlidersIcon className="h-3.5 w-3.5" />
          </button>

          {canEdit && (
            <button
              type="button"
              title="Remove field"
              aria-label={`Remove ${field.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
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
