import { useAppDispatch } from "@/lib/hooks";
import {
  addFieldToRecord,
  removeFieldFromRecord,
  reorderFieldsInRecord,
  updateFieldInActiveContract,
} from "@/store/contracts/ducks";
import type { ContractField, ContractRecord } from "@/types/contract";

const createField = (position: number): ContractField => ({
  id: crypto.randomUUID(),
  order: position,
  name: `field_${position + 1}`,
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
});

// The field edits the builders can make to one record.
export const useFieldActions = (record: ContractRecord, canEdit: boolean) => {
  const dispatch = useAppDispatch();
  const recordId = record.id;

  return {
    onAddField: () => {
      if (!canEdit) return;

      dispatch(
        addFieldToRecord({
          recordId,
          field: createField(record.fields.length),
          insertAt: null,
        }),
      );
    },
    onUpdateField: (fieldId: string, patch: Partial<ContractField>) => {
      dispatch(updateFieldInActiveContract({ recordId, fieldId, patch }));
    },
    onDeleteField: (fieldId: string) => {
      dispatch(removeFieldFromRecord({ recordId, fieldId }));
    },
    onReorderFields: (orderedFieldIds: string[]) => {
      dispatch(reorderFieldsInRecord({ recordId, orderedFieldIds }));
    },
  };
};
