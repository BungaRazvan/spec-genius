import React, { useState } from "react";
import { FileCheck2 } from "lucide-react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import type { Contract } from "@/types/contract";

import { FileDropzone } from "./FileDropzone";
import { FILE_EXTENSIONS } from "./fileTypes";
import { selectSampleSelector } from "./selectors";
import { validateContractFile } from "./thunks";
import { useValidationJob } from "./useValidationJob";
import { ValidationFindings } from "./ValidationFindings";
import { ValidationJobStatus } from "./ValidationJobStatus";

interface FileValidatorProps {
  contract: Contract;
  recordId: string | null;
}

export const FileValidator = (props: FileValidatorProps) => {
  const { contract, recordId } = props;
  const dispatch = useAppDispatch();
  const { validating, validationError, report } =
    useAppSelector(selectSampleSelector);
  const [partnerFilename, setPartnerFilename] = useState("");
  const job = useValidationJob(contract.id);
  const maxBytes = useAppSelector(
    (state) => state.auth.activeTenant?.max_upload_bytes,
  );
  const target = { contractId: contract.id, recordId };

  const testFile = (file: File) => {
    setPartnerFilename(file.name);
    dispatch(validateContractFile({ ...target, file }));
  };

  const checkName = (event: React.FormEvent) => {
    event.preventDefault();
    dispatch(
      validateContractFile({ ...target, filename: partnerFilename.trim() }),
    );
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 text-foreground shadow-xs">
      <div className="flex items-start gap-2.5">
        <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div>
          <h2 className="text-base font-bold text-foreground">
            Live File &amp; Filename Validator
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Checks the file name and every row against version{" "}
            {contract.version}. Uploaded files are deleted once tested.
          </p>
        </div>
      </div>

      <form onSubmit={checkName} className="mt-4">
        <label
          htmlFor="partner-filename"
          className="block text-xs font-semibold text-body"
        >
          Incoming Partner File Name to Test
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="partner-filename"
            type="text"
            value={partnerFilename}
            onChange={(event) => setPartnerFilename(event.target.value)}
            className="w-full rounded-lg border border-border bg-card px-3 py-2 font-mono text-xs text-foreground focus:border-brand-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={validating || !partnerFilename.trim()}
            className="shrink-0 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-subtle disabled:opacity-40"
          >
            Check name
          </button>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-faint">
          {contract.filename_pattern
            ? `Expected: ${contract.filename_pattern}`
            : "No filename pattern is set."}
        </p>
      </form>

      <FileDropzone
        extensions={[FILE_EXTENSIONS[contract.format]]}
        disabled={validating}
        maxBytes={maxBytes}
        onFile={testFile}
      />

      {validating && (
        <p className="mt-3.5 text-xs text-muted-foreground">
          Uploading and testing...
        </p>
      )}
      {validationError && (
        <p role="alert" className="mt-3.5 text-xs font-medium text-rose-700">
          {validationError}
        </p>
      )}
      {report && <ValidationFindings report={report} />}
      {job && <ValidationJobStatus job={job} />}
    </div>
  );
};
