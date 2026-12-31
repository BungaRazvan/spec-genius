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

import type { DemoField } from "./demoTypes";
import VisualSpecFieldRow from "./VisualSpecFieldRow";

type DemoFieldTableProps = {
  fields: DemoField[];
  visibleFields: DemoField[];
  selectedFieldId: string;
  setSelectedFieldId: (id: string) => void;
  onUpdateField: (id: string, patch: Partial<DemoField>) => void;
  onDeleteField: (id: string) => void;
  onReorderFields: (orderedFieldIds: string[]) => void;
};

export default function DemoFieldTable({
  fields,
  visibleFields,
  selectedFieldId,
  setSelectedFieldId,
  onUpdateField,
  onDeleteField,
  onReorderFields,
}: DemoFieldTableProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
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

  return (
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
  );
}
