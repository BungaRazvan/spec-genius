import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import type { FieldType } from '../../types/contract';
import { getExcelColumnLabel, type DemoField } from './demoTypes';

type VisualSpecFieldRowProps = {
  field: DemoField;
  position: number;
  isSelected: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<DemoField>) => void;
  onDelete: () => void;
};

const FIELD_TYPES: FieldType[] = [
  'string',
  'integer',
  'decimal',
  'date',
  'datetime',
  'boolean',
  'enum',
];

function BooleanToggle({
  checked,
  label,
  title,
  onChange,
}: {
  checked: boolean;
  label: string;
  title: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      title={title}
      className="inline-flex cursor-pointer items-center justify-center"
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        className={`relative h-4 w-7 rounded-full transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500 ${
          checked ? 'bg-indigo-600' : 'bg-slate-200'
        }`}
      />
    </label>
  );
}

export default function VisualSpecFieldRow({
  field,
  position,
  isSelected,
  canDelete,
  onSelect,
  onUpdate,
  onDelete,
}: VisualSpecFieldRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: field.id });

  return (
    <tr
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      onClick={onSelect}
      className={`border-b border-slate-100 transition-colors ${
        isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50/90'
      }`}
    >
      <td className="whitespace-nowrap py-2.5 pl-3 pr-2">
        <div className="flex items-center gap-1">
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
          <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
            {position + 1} · {getExcelColumnLabel(position)}
          </span>
        </div>
      </td>

      <td className="min-w-[180px] px-3 py-2.5">
        <input
          type="text"
          value={field.name}
          onChange={(event) => onUpdate({ name: event.target.value })}
          aria-label={`Field name for ${field.name}`}
          className="w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 focus:border-slate-300 focus:bg-white focus:outline-none"
        />
      </td>

      <td className="min-w-[120px] px-3 py-2.5">
        <select
          value={field.type}
          onChange={(event) =>
            onUpdate({ type: event.target.value as FieldType })
          }
          aria-label={`Type for ${field.name}`}
          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
        >
          {FIELD_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </td>

      <td className="px-3 py-2.5 text-center">
        <BooleanToggle
          checked={field.required}
          label={`Required for ${field.name}`}
          title="The column must be present in the incoming file."
          onChange={(required) => onUpdate({ required })}
        />
      </td>

      <td className="px-3 py-2.5 text-center">
        <BooleanToggle
          checked={field.nullable}
          label={`Allow empty values for ${field.name}`}
          title="When enabled, rows may contain a blank value in this column."
          onChange={(nullable) => onUpdate({ nullable })}
        />
      </td>

      <td className="min-w-[180px] px-3 py-2.5">
        <input
          type="text"
          value={field.rule}
          onChange={(event) => onUpdate({ rule: event.target.value })}
          aria-label={`Validation rule for ${field.name}`}
          className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-[10px] text-slate-700"
        />
      </td>

      <td className="py-2.5 pl-2 pr-3 text-right">
        <div className="inline-flex items-center justify-end gap-1">
          {field.bizNote && (
            <span
              title="Business note included"
              className="rounded border border-amber-200 bg-amber-50 px-1.5 py-1 text-[10px] font-semibold text-amber-800"
            >
              Biz
            </span>
          )}
          {field.techNote && (
            <span
              title="Technical note included"
              className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-1 text-[10px] font-semibold text-indigo-700"
            >
              Tech
            </span>
          )}
          <button
            type="button"
            title="Remove field"
            aria-label={`Remove ${field.name}`}
            disabled={!canDelete}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}
