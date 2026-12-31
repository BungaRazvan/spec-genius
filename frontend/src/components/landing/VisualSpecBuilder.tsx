import { useState } from "react";

import type { FieldType } from "../../types/contract";
import DemoFieldTable from "./DemoFieldTable";
import DemoFieldToolbar from "./DemoFieldToolbar";
import DemoFilenameBar from "./DemoFilenameBar";
import type { DemoField, DemoTab } from "./demoTypes";
import VisualSpecFieldInspector from "./VisualSpecFieldInspector";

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
  const visibleFields = fields.filter((field) => {
    const matchesSearch = field.name
      .toLowerCase()
      .includes(fieldSearch.trim().toLowerCase());
    const matchesType =
      fieldTypeFilter === "all" || field.type === fieldTypeFilter;
    return matchesSearch && matchesType;
  });

  const selectedPosition = fields.findIndex(
    (field) => field.id === selectedField.id,
  );

  return (
    <div className="bg-slate-50/70">
      <DemoFilenameBar />

      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12">
        <div
          className={`min-w-0 bg-white lg:border-r border-slate-200 overflow-x-auto ${
            isInspectorOpen
              ? "lg:col-span-8 xl:col-span-9 2xl:col-span-10"
              : "lg:col-span-12"
          }`}
        >
          <DemoFieldToolbar
            search={fieldSearch}
            onSearchChange={setFieldSearch}
            typeFilter={fieldTypeFilter}
            onTypeFilterChange={setFieldTypeFilter}
            isInspectorOpen={isInspectorOpen}
            onToggleInspector={() => setIsInspectorOpen((open) => !open)}
            onAddField={onAddField}
          />

          <div className="px-4 sm:px-6 py-2 border-b border-slate-100 text-[11px] text-slate-500">
            {visibleFields.length} of {fields.length} fields shown
          </div>

          <DemoFieldTable
            fields={fields}
            visibleFields={visibleFields}
            selectedFieldId={selectedFieldId}
            setSelectedFieldId={setSelectedFieldId}
            onUpdateField={onUpdateField}
            onDeleteField={onDeleteField}
            onReorderFields={onReorderFields}
          />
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
