import React, { useEffect, useState } from "react";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";

import type { ContractField, ContractRecord } from "@/types/contract";

import { FieldTableHead } from "./FieldTableHead";
import { FieldTableToolbar, FieldTypeFilter } from "./FieldTableToolbar";
import { getExcelColumnLabel } from "./fieldUtils";
import { SortableFieldRow } from "./SortableFieldRow";
import { SpecificationFieldInspector } from "./SpecificationFieldInspector";

interface SpecificationFieldTableProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
  onAddField: () => void;
  onReorderFields: (orderedFieldIds: string[]) => void;
}

const SpecificationFieldTable = (props: SpecificationFieldTableProps) => {
  const {
    record,
    canEdit,
    onUpdateField,
    onDeleteField,
    onAddField,
    onReorderFields,
  } = props;

  const [fieldSearch, setFieldSearch] = useState("");
  const [fieldTypeFilter, setFieldTypeFilter] =
    useState<FieldTypeFilter>("all");
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    record.fields[0]?.id ?? null,
  );
  const selectedField =
    record.fields.find((field) => field.id === selectedFieldId) ??
    record.fields[0] ??
    null;
  const selectedPosition = selectedField
    ? record.fields.indexOf(selectedField)
    : -1;

  useEffect(() => {
    if (!selectedFieldId && record.fields.length > 0) {
      setSelectedFieldId(record.fields[0].id);
    } else if (
      selectedFieldId &&
      !record.fields.some((field) => field.id === selectedFieldId)
    ) {
      setSelectedFieldId(record.fields[0]?.id ?? null);
    }
  }, [record.fields, selectedFieldId]);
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

  const toggleInspector = () => setIsInspectorOpen((open) => !open);

  return (
    <>
      <FieldTableToolbar
        search={fieldSearch}
        onSearchChange={setFieldSearch}
        typeFilter={fieldTypeFilter}
        onTypeFilterChange={setFieldTypeFilter}
        visibleCount={visibleFields.length}
        totalCount={record.fields.length}
        canEdit={canEdit}
        onAddField={onAddField}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-12">
        <div
          className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm ${
            isInspectorOpen ? "xl:col-span-9" : "xl:col-span-12"
          }`}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <FieldTableHead />
                <tbody>
                  <SortableContext
                    items={visibleFields.map((field) => field.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {visibleFields.length > 0 ? (
                      visibleFields.map((field) => (
                        <SortableFieldRow
                          key={field.id}
                          field={field}
                          position={record.fields.indexOf(field)}
                          canEdit={canEdit}
                          isSelected={field.id === selectedField?.id}
                          onChange={(patch) => onUpdateField(field.id, patch)}
                          onDelete={() => onDeleteField(field.id)}
                          onSelect={() => setSelectedFieldId(field.id)}
                          onInspect={toggleInspector}
                        />
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-xs text-muted-foreground"
                        >
                          {record.fields.length === 0
                            ? "Add a field to start defining this specification."
                            : "No fields match the current filters."}
                        </td>
                      </tr>
                    )}
                  </SortableContext>
                </tbody>
              </table>
            </div>
          </DndContext>
          {canEdit && (
            <div className="border-t border-line-faint bg-subtle/60 px-4 py-2.5">
              <button
                type="button"
                onClick={onAddField}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:text-brand-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>
          )}
        </div>

        {isInspectorOpen && selectedField && (
          <div className="xl:sticky xl:top-4 xl:col-span-3 xl:max-h-[calc(100vh-8rem)] xl:self-start xl:overflow-y-auto">
            <SpecificationFieldInspector
              field={selectedField}
              columnLabel={getExcelColumnLabel(selectedPosition)}
              canEdit={canEdit}
              onUpdateField={(patch) => onUpdateField(selectedField.id, patch)}
              onClose={() => setIsInspectorOpen(false)}
            />
          </div>
        )}
      </div>
    </>
  );
};

export default SpecificationFieldTable;
