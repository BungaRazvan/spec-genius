import React, { useState } from "react";

import { FileDropzone } from "@/components/specification/sample/FileDropzone";
import { FILE_EXTENSIONS } from "@/components/specification/sample/fileTypes";
import type { ValidationReport } from "@/components/specification/sample/types";
import { ValidationFindings } from "@/components/specification/sample/ValidationFindings";
import { portalFetch } from "@/lib/portalApi";
import { extractError } from "@/lib/utils";
import type { PortalReview } from "@/types/review";

import type { CommentAnchor } from "../review/CommentThread";

const MAX_BYTES = 5 * 1024 * 1024;

export const ClientFileTest = ({
  review,
  onDiscuss,
}: {
  review: PortalReview;
  onDiscuss: (anchor: CommentAnchor, about: string) => void;
}) => {
  const [version, setVersion] = useState<"draft" | "mine">("draft");
  const [recordId, setRecordId] = useState("");
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const contract =
    version === "mine" && review.proposal
      ? review.proposal.contract
      : review.contract;
  const record =
    contract.records.find((item) => item.id === recordId) ??
    contract.records[0];

  const test = async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    body.append("version", version);

    // A workbook is tested as a whole; other files hold one record.
    if (contract.format !== "excel" && record) {
      body.append("record", record.id);
    }

    setBusy(true);
    setError("");
    setReport(null);

    try {
      setReport(
        await portalFetch<ValidationReport>(
          `reviews/${review.id}/validate-file/`,
          { method: "POST", body },
        ),
      );
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  // Failing columns that match a field can be turned into a comment.
  const failing = (record?.fields ?? []).filter((field) =>
    report?.findings.some(
      (finding) =>
        finding.level === "error" &&
        [field.name, field.target_name].includes(finding.column ?? ""),
    ),
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-bold text-slate-900">
        Try one of your files
      </h2>
      <p className="mt-1 text-xs text-slate-600">
        The file is checked and then discarded. Nobody else sees it.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {review.proposal && (
          <select
            aria-label="Test against"
            value={version}
            onChange={(event) => {
              setVersion(event.target.value as "draft" | "mine");
              setReport(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="draft">Against the team's draft</option>
            <option value="mine">Against my saved version</option>
          </select>
        )}
        {contract.format !== "excel" && contract.records.length > 1 && (
          <select
            aria-label="Record"
            value={record?.id}
            onChange={(event) => {
              setRecordId(event.target.value);
              setReport(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {contract.records.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <FileDropzone
        extensions={[FILE_EXTENSIONS[contract.format]]}
        disabled={busy}
        maxBytes={MAX_BYTES}
        onFile={test}
      />

      {busy && <p className="mt-3 text-xs text-slate-500">Testing…</p>}
      {error && (
        <p role="alert" className="mt-3 text-xs text-rose-700">
          {error}
        </p>
      )}
      {report && <ValidationFindings report={report} />}
      {failing.length > 0 && review.status === "open" && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          Ask the team about:
          {failing.map((field) => (
            <button
              key={field.id}
              type="button"
              onClick={() =>
                onDiscuss(
                  { record_lineage: record.id, field_lineage: field.id },
                  field.name,
                )
              }
              className="rounded border border-slate-300 px-2 py-1 font-mono font-semibold text-indigo-700"
            >
              {field.name}
            </button>
          ))}
        </p>
      )}
    </div>
  );
};
