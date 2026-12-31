import React from "react";

import { useAppDispatch } from "@/lib/hooks";
import type { ContractRecord } from "@/types/contract";

import { setSampleRecordId } from "./ducks";

interface RecordPickerProps {
  records: ContractRecord[];
  recordId: string;
}

// CSV, TXT and JSON files hold one record; Excel holds them all as sheets.
export const RecordPicker = ({ records, recordId }: RecordPickerProps) => {
  const dispatch = useAppDispatch();

  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
      Record
      <select
        value={recordId}
        onChange={(event) => dispatch(setSampleRecordId(event.target.value))}
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
      >
        {records.map((record) => (
          <option key={record.id} value={record.id}>
            {record.name}
          </option>
        ))}
      </select>
    </label>
  );
};
