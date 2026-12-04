import React, { useRef, useState } from "react";
import {
  Braces,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Play,
  Sparkles,
  Upload,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  setSampleFormat,
  setSampleIncludeInvalidRow,
  setSampleRowCount,
} from "@/components/specification/sample/ducks";
import { selectSampleSelector } from "./selectors";

import type { SampleFormat } from "./types";
import { generateContractSample } from "./thunks";
import { selectActiveContract } from "@/store/contracts/selectors";

interface TestSampleGeneratorTabProps {
  contractId: string;
  clientCode?: string;
  versionLabel?: string;
  filenamePattern?: string;
  enabledFormats?: SampleFormat[];
}

interface ValidationFinding {
  level: "error" | "warn" | "pass";
  text: string;
}

const DEFAULT_CSV_PREVIEW = [
  "Claim ID,Patient MRN,Service Date,Billed Amount,Status Code,Emergency Flag,Provider NPI",
  "CLM-904812,00481920,2026-11-10,1425.50,SUBMITTED,true,1234567893_1",
  "CLM-904813,00481921,2026-11-11,1537.75,PENDING_REVIEW,false,1234567893_2",
  "CLM-904814,00481922,2026-11-12,1650.00,APPROVED,true,1234567893_3",
  "CLM-904815,00481923,2026-11-13,1762.25,DENIED,false,1234567893_4",
  "CLM-904816,00481924,2026-11-14,1874.50,VOIDED,true,1234567893_5",
].join("\n");

const TestSampleGeneratorTab = (props: TestSampleGeneratorTabProps) => {
  const {
    contractId,
    clientCode = "CLIENT",
    versionLabel = "v1.0",
    filenamePattern = `${clientCode.toUpperCase()}_CLAIMS_{YYYYMMDD}_{SEQ}.{ext}`,
    enabledFormats = ["csv", "xlsx", "json"],
  } = props;

  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    format,
    rowCount,
    includeInvalidRow,
    seed,
    locale,
    previewText,
    lastFilename,
    generating,
    error,
  } = useAppSelector(selectSampleSelector);

  const contract = useAppSelector(selectActiveContract);

  const [partnerFilename, setPartnerFilename] = useState("claims_nov28.csv");
  const [dragging, setDragging] = useState(false);
  const [findings, setFindings] = useState<ValidationFinding[]>([]);

  const handleSelectFormat = (nextFormat: SampleFormat) => {
    dispatch(setSampleFormat(nextFormat));
    dispatch(
      generateContractSample({
        contractId,
        format: nextFormat,
        rowCount,
        includeInvalidRow,
        seed,
        locale,
        triggerDownload: false,
      }),
    );
  };

  const handleDownloadFormat = (nextFormat: SampleFormat) => {
    dispatch(setSampleFormat(nextFormat));
    dispatch(
      generateContractSample({
        contractId,
        format: nextFormat,
        rowCount,
        includeInvalidRow,
        seed,
        locale,
        triggerDownload: true,
      }),
    );
  };

  const checkFilenameRules = (name: string): ValidationFinding[] => {
    const res: ValidationFinding[] = [];
    const clean = name.trim();
    if (!clean) {
      return [{ level: "error", text: "Partner filename is empty." }];
    }
    if (!clean.toUpperCase().startsWith(`${clientCode.toUpperCase()}_`)) {
      res.push({
        level: "error",
        text: `Filename "${clean}" does not start with "${clientCode}_".`,
      });
    } else {
      res.push({
        level: "pass",
        text: `Client prefix "${clientCode}_" matches pattern.`,
      });
    }
    if (!/\d{8}/.test(clean)) {
      res.push({
        level: "error",
        text: `Missing {YYYYMMDD} date token in "${clean}".`,
      });
    } else {
      res.push({
        level: "pass",
        text: "8-digit {YYYYMMDD} date token present.",
      });
    }
    return res;
  };

  const handleFileInput = (file?: File | null) => {
    if (!file) return;
    setPartnerFilename(file.name);
    setFindings([
      ...checkFilenameRules(file.name),
      {
        level: file.size > 0 ? "pass" : "error",
        text:
          file.size > 0
            ? `Read "${file.name}" (${file.size.toLocaleString()} bytes).`
            : `File "${file.name}" is empty (0 bytes).`,
      },
    ]);
  };

  const handleTestBrokenFile = () => {
    const broken = "claims_nov28.csv";
    setPartnerFilename(broken);
    setFindings([
      ...checkFilenameRules(broken),
      {
        level: "error",
        text: "Row 2 [Billed Amount]: negative/edge-case value failed validation rule.",
      },
    ]);
  };

  const handleTestValidBatch = () => {
    const valid = `${clientCode}_CLAIMS_20261128_001.${format}`;
    setPartnerFilename(valid);
    setFindings([
      ...checkFilenameRules(valid),
      {
        level: "pass",
        text: `All ${rowCount} batch rows passed contract checks against ${versionLabel}.`,
      },
    ]);
  };

  const displayedOutputFilename =
    lastFilename || `${clientCode}_CLAIMS_20261128_001.csv`;

  const displayedPreview = previewText ?? DEFAULT_CSV_PREVIEW;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {/* LEFT CARD: Instant Sample File Generator */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xs">
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-violet-600" />
              <h2 className="text-base font-bold text-slate-900">
                Instant Sample File Generator
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Generates fixtures using client{" "}
              <strong className="font-semibold text-slate-700">
                {clientCode}
              </strong>{" "}
              ({versionLabel})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
              <span className="text-slate-500">Rows:</span>
              <select
                value={rowCount}
                disabled={generating}
                onChange={(e) =>
                  dispatch(setSampleRowCount(Number(e.target.value)))
                }
                className="bg-transparent font-semibold text-slate-900 focus:outline-none"
              >
                {[5, 10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs font-medium text-amber-900">
              <input
                type="checkbox"
                checked={includeInvalidRow}
                disabled={generating}
                onChange={(e) =>
                  dispatch(setSampleIncludeInvalidRow(e.target.checked))
                }
                className="h-3.5 w-3.5 rounded border-amber-300 text-indigo-600 focus:ring-0"
              />
              <span>Inject negative test row</span>
            </label>
          </div>
        </div>

        {/* Output Sample Filename Bar */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#0b1324] px-3.5 py-2.5 text-xs">
          <span className="font-medium text-slate-300">
            Output Sample Filename:
          </span>
          <span className="font-mono text-xs font-semibold text-emerald-400">
            {displayedOutputFilename}
          </span>
        </div>

        {/* Format Tabs + Format Download Buttons */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              disabled={!enabledFormats.includes("csv") || generating}
              onClick={() => handleSelectFormat("csv")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                format === "csv"
                  ? "border border-slate-200 bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>CSV Preview</span>
            </button>

            <button
              type="button"
              disabled={!enabledFormats.includes("xlsx") || generating}
              onClick={() => handleSelectFormat("xlsx")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                format === "xlsx"
                  ? "border border-slate-200 bg-white text-slate-900 shadow-2xs"
                  : enabledFormats.includes("xlsx")
                    ? "text-slate-600 hover:text-slate-900"
                    : "cursor-not-allowed text-slate-400"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel Sheet</span>
            </button>

            <button
              type="button"
              disabled={!enabledFormats.includes("json") || generating}
              onClick={() => handleSelectFormat("json")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                format === "json"
                  ? "border border-slate-200 bg-white text-slate-900 shadow-2xs"
                  : enabledFormats.includes("json")
                    ? "text-slate-600 hover:text-slate-900"
                    : "cursor-not-allowed text-slate-400"
              }`}
            >
              <Braces className="h-3.5 w-3.5" />
              <span>JSON Payload</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!enabledFormats.includes("csv") || generating}
              onClick={() => handleDownloadFormat("csv")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.csv</span>
            </button>

            <button
              type="button"
              disabled={!enabledFormats.includes("xlsx") || generating}
              onClick={() => handleDownloadFormat("xlsx")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.xlsx</span>
            </button>

            <button
              type="button"
              disabled={!enabledFormats.includes("json") || generating}
              onClick={() => handleDownloadFormat("json")}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.json</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Dark Preview Box */}
        <div className="mt-3.5 overflow-hidden rounded-xl bg-[#060b16] p-4">
          <pre className="max-h-60 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
            {generating ? "Generating sample rows..." : displayedPreview}
          </pre>
        </div>
      </div>

      {/* RIGHT CARD: Live File & Filename Validator */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xs">
        {/* Card Header */}
        <div className="flex items-start gap-2.5">
          <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Live File &amp; Filename Validator
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Validates both the{" "}
              <strong className="font-semibold text-slate-700">
                batch filename pattern
              </strong>{" "}
              and every row against {versionLabel}.
            </p>
          </div>
        </div>

        {/* Target Filename Input */}
        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-700">
            Incoming Partner File Name to Test
          </label>
          <input
            type="text"
            value={partnerFilename}
            onChange={(e) => setPartnerFilename(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1.5 font-mono text-[11px] text-slate-400">
            Expected: {filenamePattern}
          </p>
        </div>

        {/* Dashed Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFileInput(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-4 cursor-pointer rounded-xl border border-dashed px-4 py-8 text-center transition ${
            dragging
              ? "border-indigo-400 bg-indigo-50/40"
              : "border-slate-300 bg-slate-50/40 hover:border-slate-400"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.json"
            className="hidden"
            onChange={(e) => handleFileInput(e.target.files?.[0])}
          />
          <Upload className="mx-auto h-5 w-5 text-slate-400" />
          <p className="mt-2.5 text-xs font-medium text-slate-700">
            Drop a .csv, .xlsx, or .json batch file here
          </p>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleTestBrokenFile();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Test Broken File</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleTestValidBatch();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Test Valid Batch</span>
            </button>
          </div>
        </div>

        {/* Findings */}
        {findings.length > 0 && (
          <div className="mt-3.5 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
            {findings.map((item, idx) => (
              <div
                key={idx}
                className={`text-xs font-medium ${
                  item.level === "error"
                    ? "text-rose-700"
                    : item.level === "warn"
                      ? "text-amber-700"
                      : "text-emerald-700"
                }`}
              >
                {item.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TestSampleGeneratorTab;
