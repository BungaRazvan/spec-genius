import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { FileDropzone } from "@/components/specification/sample/FileDropzone";
import { Button } from "@/components/ui/button";
import { useAppDispatch } from "@/lib/hooks";
import { extensionOf, track } from "@/lib/telemetry/analytics";
import { createContract, previewImport } from "@/store/contracts/thunks";
import type { ImportPreview } from "@/types/contract";

import {
  ContractDetailsFields,
  EMPTY_DETAILS,
  toContractDetails,
} from "./ContractDetailsFields";
import {
  ImportPreviewTable,
  nameProblem,
  type ImportRecord,
} from "./ImportPreviewTable";

const EXTENSIONS = ["csv", "txt", "xlsx", "json"];

// JSON records list their array fields by name, so renames must follow.
const toRecord = (record: ImportRecord, detected: ImportRecord) => {
  const renamed = new Map(
    record.fields.map((field, index) => [
      detected.fields[index].name,
      field.name.trim(),
    ]),
  );
  const arrays = record.format_settings.array_paths as string[] | undefined;

  return {
    ...record,
    id: crypto.randomUUID(),
    format_settings: arrays
      ? {
          ...record.format_settings,
          array_paths: arrays.map((path) => renamed.get(path) ?? path),
        }
      : record.format_settings,
    fields: record.fields.map((field) => ({
      ...field,
      name: field.name.trim(),
      id: crypto.randomUUID(),
    })),
  };
};

export const ImportContractModal = ({ onClose }: { onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  // The preview's records with the user's changes.
  const [records, setRecords] = useState<ImportRecord[]>([]);
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const invalid = records.some((record) =>
    record.fields.some((_, index) => nameProblem(record, index)),
  );

  const read = async (next: File, header: boolean) => {
    setFile(next);
    setHasHeader(header);
    setError("");
    setBusy(true);
    const result = await dispatch(
      previewImport({ file: next, hasHeader: header }),
    );
    setBusy(false);

    const extension = extensionOf(next.name);

    if (previewImport.fulfilled.match(result)) {
      track("import_previewed", { extension });
      setPreview(result.payload);
      setRecords(result.payload.records);
    } else {
      track("import_failed", { extension });
      setPreview(null);
      setRecords([]);
      setError(result.payload ?? "The file could not be read.");
    }
  };

  const choose = (next: File) => {
    setDetails({ ...details, title: next.name.replace(/\.[^.]+$/, "") });
    read(next, true);
  };

  const startOver = () => {
    setFile(null);
    setPreview(null);
    setRecords([]);
    setError("");
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!preview || invalid) return;

    setError("");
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
        records: records.map((record, index) =>
          toRecord(record, preview.records[index]),
        ),
      }),
    );
    setBusy(false);

    if (createContract.fulfilled.match(result)) {
      track("contract_created", { source: "import", format: preview.format });
      onClose();
      navigate(`/contracts/${result.payload.id}`);
    } else {
      setError(result.payload ?? "The contract could not be created.");
    }
  };

  const headerToggle = file && !file.name.toLowerCase().endsWith(".json") && (
    <label className="flex items-center gap-2 text-xs text-body">
      <input
        type="checkbox"
        checked={hasHeader}
        disabled={busy}
        onChange={(event) => read(file, event.target.checked)}
      />
      First row is a header
    </label>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40" />
        <Dialog.Content
          // A stray click outside must not throw away edits.
          onInteractOutside={(event) => file && event.preventDefault()}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-card shadow-xl"
        >
          <header className="flex items-start justify-between gap-4 border-b border-line-faint px-6 py-4">
            <div>
              <Dialog.Title className="text-base font-semibold text-foreground">
                Import contract
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-muted-foreground">
                Fields and types are worked out from a sample data file. The
                file is not stored.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="rounded-md p-1 text-faint hover:text-body"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </header>

          <form onSubmit={handleCreate} className="flex min-h-0 flex-col">
            <div className="space-y-4 overflow-y-auto px-6 py-4">
              {!preview && (
                <>
                  <FileDropzone
                    extensions={EXTENSIONS}
                    label="Sample file"
                    disabled={busy}
                    onFile={choose}
                  />
                  {headerToggle}
                  {busy && (
                    <p className="text-sm text-muted-foreground">
                      Reading {file?.name}…
                    </p>
                  )}
                </>
              )}

              {preview && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      {file?.name}: {preview.rows_read} rows read.
                    </p>
                    <div className="flex items-center gap-4">
                      {headerToggle}
                      <Button
                        type="button"
                        variant="link"
                        size="xs"
                        disabled={busy}
                        onClick={startOver}
                      >
                        Choose another file
                      </Button>
                    </div>
                  </div>
                  {preview.warnings.length > 0 && (
                    <ul className="list-disc rounded-md bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-800">
                      {preview.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  )}
                  <ImportPreviewTable
                    records={records}
                    detected={preview.records}
                    onChange={setRecords}
                  />
                  <div className="space-y-3.5 border-t border-line-faint pt-4">
                    <ContractDetailsFields
                      value={details}
                      onChange={setDetails}
                    />
                  </div>
                </>
              )}
            </div>

            <footer className="border-t border-line-faint px-6 py-4">
              {error && (
                <div
                  role="alert"
                  className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                >
                  Cancel
                </Button>
                {preview && (
                  <Button type="submit" size="sm" disabled={busy || invalid}>
                    Create draft
                  </Button>
                )}
              </div>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
