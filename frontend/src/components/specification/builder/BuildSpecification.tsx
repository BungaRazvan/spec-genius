import React from "react";

import type {
  ContractFormat,
  ContractRecord,
  Contract,
} from "@/types/contract";

import DelimitedTextBuilder from "./DelimitedTextBuilder";
import JsonSchemaBuilder from "./JsonSchemaBuilder";
import SpecificationFieldTable from "./SpecificationFieldTable";
import { useFieldActions } from "./useFieldActions";

interface RecordBuilderProps {
  format: ContractFormat;
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

const RecordBuilder = (props: RecordBuilderProps) => {
  const { format, record, canEdit, onUpdateRecord } = props;
  const { onReorderFields, ...fieldActions } = useFieldActions(record, canEdit);
  const shared = { record, canEdit, ...fieldActions };

  switch (format) {
    case "json":
      return <JsonSchemaBuilder {...shared} onUpdateRecord={onUpdateRecord} />;
    case "csv":
    case "txt":
      return (
        <DelimitedTextBuilder {...shared} onReorderFields={onReorderFields} />
      );
    default:
      return (
        <SpecificationFieldTable
          {...shared}
          onReorderFields={onReorderFields}
        />
      );
  }
};

interface BuildSpecificationProps {
  contract: Contract;
  activeRecord: ContractRecord | null;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

const BuildSpecification = (props: BuildSpecificationProps) => {
  const { contract, activeRecord, canEdit, onUpdateRecord } = props;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {activeRecord && (
          <RecordBuilder
            format={contract.format}
            record={activeRecord}
            canEdit={canEdit}
            onUpdateRecord={onUpdateRecord}
          />
        )}
      </div>
    </div>
  );
};

export default BuildSpecification;
