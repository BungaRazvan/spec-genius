import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { FileDropzone } from "@/components/specification/sample/FileDropzone";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { extensionOf, track } from "@/lib/telemetry/analytics";
import { selectContractsError } from "@/store/contracts/selectors";
import { createContract, previewImport } from "@/store/contracts/thunks";
import type { ImportPreview } from "@/types/contract";

import {
  ContractDetailsFields,
  EMPTY_DETAILS,
  toContractDetails,
} from "./ContractDetailsFields";
import { ImportPreviewTable } from "./ImportPreviewTable";

const EXTENSIONS = ["csv", "txt", "xlsx", "json"];

export const ImportContractModal = ({ onClose }: { onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const createError = useAppSelector(selectContractsError);

  const [file, setFile] = useState<File | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [readError, setReadError] = useState("");
  const [busy, setBusy] = useState(false);

  const read = async (next: File, header: boolean) => {
    setFile(next);
    setHasHeader(header);
    setPreview(null);
    setReadError("");
    setBusy(true);
    const result = await dispatch(
      previewImport({ file: next, hasHeader: header }),
    );
    setBusy(false);

    const extension = extensionOf(next.name);

    if (previewImport.fulfilled.match(result)) {
      track("import_previewed", { extension });
      setPreview(result.payload);
    } else {
      track("import_failed", { extension });
      setReadError(result.payload ?? "The file could not be read.");
    }
  };

  const choose = (next: File) => {
    setDetails({ ...details, title: next.name.replace(/\.[^.]+$/, "") });
    read(next, true);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!preview) return;

    setBusy(true);
    const result = await dispatch(
      createContract({
        ...toContractDetails(details),
        description: "",
        version: "1.0.0",
        format: preview.format,
        encoding: preview.encoding,
        delivery_method: "manual_upload",
        format_config: preview.format_config,
        delivery_config: {},
        records: preview.records.map((record) => ({
          ...record,
          id: crypto.randomUUID(),
          fields: record.fields.map((field) => ({
            ...field,
            id: crypto.randomUUID(),
          })),
        })),
      }),
    );
    setBusy(false);

    if (createContract.fulfilled.match(result)) {
      track("contract_created", { source: "import", format: preview.format });
      onClose();
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const error = readError || (preview && createError);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-label="Import contract"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Import contract
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Fields and types are worked out from a sample data file. The file is
          not stored.
        </p>

        <FileDropzone
          extensions={EXTENSIONS}
          label="Sample file"
          disabled={busy}
          onFile={choose}
        />

        {file && !file.name.toLowerCase().endsWith(".json") && (
          <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={hasHeader}
              disabled={busy}
              onChange={(event) => read(file, event.target.checked)}
            />
            First row is a header
          </label>
        )}

        {busy && !preview && (
          <p className="mt-3 text-sm text-slate-500">Reading {file?.name}…</p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
          {preview && (
            <>
              {preview.warnings.length > 0 && (
                <ul className="list-disc rounded-md bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-800">
                  {preview.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-slate-500">
                {file?.name}: {preview.rows_read} rows read. You can change any
                field after creating the draft.
              </p>
              <ImportPreviewTable preview={preview} />
              <ContractDetailsFields value={details} onChange={setDetails} />
            </>
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600"
            >
              Cancel
            </button>
            {preview && (
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                Create draft
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
