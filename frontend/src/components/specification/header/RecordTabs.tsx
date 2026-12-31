import React, { useState } from "react";
import { Plus } from "lucide-react";

import { useAppDispatch } from "@/lib/hooks";
import {
  addRecordToActiveContract,
  removeRecordFromActiveContract,
  setActiveRecordId,
  updateRecordInActiveContract,
} from "@/store/contracts/ducks";
import type { Contract, ContractRecord } from "@/types/contract";

import { RecordTab } from "./RecordTab";

const nextSheetName = (records: ContractRecord[]) => {
  let number = 1;

  while (records.some((record) => record.name === `Sheet${number}`)) {
    number += 1;
  }

  return `Sheet${number}`;
};

interface RecordTabsProps {
  contract: Contract;
  activeRecord: ContractRecord | null;
  canEdit: boolean;
}

export const RecordTabs = (props: RecordTabsProps) => {
  const { contract, activeRecord, canEdit } = props;
  const dispatch = useAppDispatch();
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const isWorkbook = contract.format === "excel";
  const canManageSheets = canEdit && isWorkbook;

  if (!isWorkbook && contract.records.length <= 1) {
    return null;
  }

  const addSheet = () => {
    const record: ContractRecord = {
      id: crypto.randomUUID(),
      name: nextSheetName(contract.records),
      description: "",
      order: contract.records.length,
      format_settings: {},
      rules: [],
      fields: [],
    };

    dispatch(addRecordToActiveContract(record));
    setRenamingId(record.id);
  };

  const removeSheet = (record: ContractRecord) => {
    if (
      contract.records.length <= 1 ||
      !window.confirm(
        `Remove the "${record.name}" sheet and its ${record.fields.length} fields?`,
      )
    ) {
      return;
    }

    dispatch(removeRecordFromActiveContract({ recordId: record.id }));
    setRenamingId(null);
  };

  const renameSheet = (record: ContractRecord, draft: string) => {
    const name = draft.trim();

    if (name && name !== record.name) {
      dispatch(
        updateRecordInActiveContract({ recordId: record.id, patch: { name } }),
      );
    }

    setRenamingId(null);
  };

  return (
    <div className="mx-auto mt-3 flex max-w-[1440px] flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <span className="shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {isWorkbook ? "Workbook sheets:" : "Records:"}
      </span>

      {contract.records.map((record) => (
        <RecordTab
          key={record.id}
          record={record}
          isActive={activeRecord?.id === record.id}
          isRenaming={renamingId === record.id}
          canManage={canManageSheets}
          canRemove={contract.records.length > 1}
          onSelect={() => dispatch(setActiveRecordId(record.id))}
          onStartRename={() => {
            dispatch(setActiveRecordId(record.id));
            setRenamingId(record.id);
          }}
          onRename={(name) => renameSheet(record, name)}
          onRemove={() => removeSheet(record)}
        />
      ))}

      {canManageSheets && (
        <button
          type="button"
          onClick={addSheet}
          className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add sheet
        </button>
      )}
    </div>
  );
};
