import React from "react";

import type { ContractField, ContractRecord } from "@/types/contract";

import { JsonPropertyTable } from "./JsonPropertyTable";
import { JsonSchemaSettings } from "./JsonSchemaSettings";

interface JsonSchemaBuilderProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
  onAddField: () => void;
}

const JsonSchemaBuilder = (props: JsonSchemaBuilderProps) => {
  const { onAddField, onUpdateField, onDeleteField, ...shared } = props;

  return (
    <div className="space-y-4">
      <JsonSchemaSettings {...shared} onAddField={onAddField} />
      <JsonPropertyTable
        {...shared}
        onUpdateField={onUpdateField}
        onDeleteField={onDeleteField}
      />
    </div>
  );
};

export default JsonSchemaBuilder;
