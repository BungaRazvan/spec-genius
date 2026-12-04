import React from "react";
import type { ContractField, ContractRecord } from "../../../types/contract";
import { SpecificationFieldTable } from "./SpecificationFieldTable";

interface DelimitedTextBuilderProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateField: (fieldId: string, patch: Partial<ContractField>) => void;
  onDeleteField: (fieldId: string) => void;
  onAddField: () => void;
  onReorderFields: (orderedFieldIds: string[]) => void;
}

const DelimitedTextBuilder: React.FC<DelimitedTextBuilderProps> = ({
  record,
  canEdit,
  ...tableProps
}) => {
  return (
    <SpecificationFieldTable
      record={record}
      canEdit={canEdit}
      {...tableProps}
    />
  );
};

export default DelimitedTextBuilder;
