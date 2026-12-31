import React, { useEffect } from "react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectCanGenerateSample,
  selectCanValidateFile,
} from "@/store/auth/selectors";
import type { Contract } from "@/types/contract";

import { clearSampleResults } from "./ducks";
import { FileValidator } from "./FileValidator";
import { RecordPicker } from "./RecordPicker";
import { SampleFileGenerator } from "./SampleFileGenerator";
import { selectSampleSelector } from "./selectors";

interface TestSampleGeneratorTabProps {
  contract: Contract;
  isDirty: boolean;
}

const TestSampleGeneratorTab = (props: TestSampleGeneratorTabProps) => {
  const { contract, isDirty } = props;
  const dispatch = useAppDispatch();
  const canGenerate = useAppSelector(selectCanGenerateSample);
  const canValidate = useAppSelector(selectCanValidateFile);
  const { recordId } = useAppSelector(selectSampleSelector);

  useEffect(() => {
    dispatch(clearSampleResults());
  }, [contract.id, contract.updated_at, dispatch]);

  const records = contract.records;
  const selected = records.find((record) => record.id === recordId);
  const activeRecordId =
    contract.format === "excel" ? null : ((selected ?? records[0])?.id ?? null);

  return (
    <div className="space-y-4">
      {isDirty && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          You have unsaved changes. Samples and tests use the last saved
          version.
        </p>
      )}

      {activeRecordId && records.length > 1 && (
        <RecordPicker records={records} recordId={activeRecordId} />
      )}

      <div
        className={`grid grid-cols-1 items-start gap-6 ${
          canGenerate && canValidate ? "lg:grid-cols-2" : ""
        }`}
      >
        {canGenerate && (
          <SampleFileGenerator contract={contract} recordId={activeRecordId} />
        )}
        {canValidate && (
          <FileValidator contract={contract} recordId={activeRecordId} />
        )}
      </div>
    </div>
  );
};

export default TestSampleGeneratorTab;
