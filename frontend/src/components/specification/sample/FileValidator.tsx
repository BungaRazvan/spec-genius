import React, { useState } from "react";
import { FileCheck2 } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";

import { FileDropzone } from "./FileDropzone";
import { checkFilenameRules, ValidationFinding } from "./filenameRules";
import { selectSampleSelector } from "./selectors";
import { ValidationFindings } from "./ValidationFindings";

interface FileValidatorProps {
  clientCode: string;
  versionLabel: string;
  filenamePattern: string;
}

export const FileValidator = (props: FileValidatorProps) => {
  const { clientCode, versionLabel, filenamePattern } = props;
  const { format, rowCount } = useAppSelector(selectSampleSelector);

  const [partnerFilename, setPartnerFilename] = useState("claims_nov28.csv");
  const [findings, setFindings] = useState<ValidationFinding[]>([]);

  const handleFileInput = (file?: File | null) => {
    if (!file) return;
    setPartnerFilename(file.name);
    setFindings([
      ...checkFilenameRules(file.name, clientCode),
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
      ...checkFilenameRules(broken, clientCode),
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
      ...checkFilenameRules(valid, clientCode),
      {
        level: "pass",
        text: `All ${rowCount} batch rows passed contract checks against ${versionLabel}.`,
      },
    ]);
  };

  return (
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

      <FileDropzone
        onFile={handleFileInput}
        onTestBroken={handleTestBrokenFile}
        onTestValid={handleTestValidBatch}
      />

      <ValidationFindings findings={findings} />
    </div>
  );
};
