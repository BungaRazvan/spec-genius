import React from "react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import DelimitedTextBuilder from "@/components/specification/builder/DelimitedTextBuilder";

import JsonSchemaBuilder from "@/components/specification/builder/JsonSchemaBuilder";

import SpecificationFieldTable from "@/components/specification/builder/SpecificationFieldTable";

import {
  addFieldToRecord,
  removeFieldFromRecord,
  reorderFieldsInRecord,
  updateFieldInActiveContract,
} from "@/store/contracts/ducks";

const BuildSpecificationCanEdit = (props) => {
  const { contract, activeRecord, updateActiveRecord, canEdit } = props;
  const dispatch = useAppDispatch();

  const handleAddField = () => {
    if (!canEdit || !activeRecord) return;
    const newField = {
      id: crypto.randomUUID(),
      order: activeRecord.fields.length,
      name: `field_${activeRecord.fields.length + 1}`,
      target_name: "",
      field_type: "string",
      required: false,
      nullable: true,
      sensitivity: "none",
      business_note: "",
      technical_note: "",
      validation_rules: {},
      sample_config: {},
      is_deprecated: false,
    };

    dispatch(
      addFieldToRecord({
        recordId: activeRecord.id,
        field: newField,
        insertAt: null,
      }),
    );
  };

  const onDeleteField = (fieldId) =>
    dispatch(
      removeFieldFromRecord({
        recordId: activeRecord.id,
        fieldId,
      }),
    );

  const onUpdateField = (fieldId, patch) => {
    dispatch(
      updateFieldInActiveContract({
        recordId: activeRecord.id,
        fieldId,
        patch,
      }),
    );
  };

  const onReorderFields = (orderedFieldIds) =>
    dispatch(
      reorderFieldsInRecord({
        recordId: activeRecord.id,
        orderedFieldIds,
      }),
    );

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {contract.format === "json" && (
          <JsonSchemaBuilder
            record={activeRecord}
            canEdit={canEdit}
            onUpdateRecord={updateActiveRecord}
            onUpdateField={onUpdateField}
            onDeleteField={onDeleteField}
            onAddField={handleAddField}
          />
        )}
        {contract.format === "txt" ||
          (contract.format === "csv" && (
            <DelimitedTextBuilder
              record={activeRecord}
              canEdit={canEdit}
              onUpdateField={onUpdateField}
              onDeleteField={onDeleteField}
              onAddField={handleAddField}
              onReorderFields={onReorderFields}
            />
          ))}

        {contract.format == "txt" && (
          <SpecificationFieldTable
            record={activeRecord}
            canEdit={canEdit}
            onUpdateField={onUpdateField}
            onDeleteField={onDeleteField}
            onAddField={handleAddField}
            onReorderFields={onReorderFields}
          />
        )}
      </div>
    </div>
  );
};

const BuildSpecification = (props) => {
  const { canEdit } = props;

  return canEdit ? <BuildSpecificationCanEdit {...props} /> : null;
};

export default BuildSpecification;
