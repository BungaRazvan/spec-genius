import React from "react";
import { Sparkles } from "lucide-react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import { setSampleFormat } from "./ducks";
import { FormatPicker } from "./FormatPicker";
import { SampleOptions } from "./SampleOptions";
import { selectSampleSelector } from "./selectors";
import { generateContractSample } from "./thunks";
import type { SampleFormat } from "./types";

const DEFAULT_CSV_PREVIEW = [
  "Claim ID,Patient MRN,Service Date,Billed Amount,Status Code,Emergency Flag,Provider NPI",
  "CLM-904812,00481920,2026-11-10,1425.50,SUBMITTED,true,1234567893_1",
  "CLM-904813,00481921,2026-11-11,1537.75,PENDING_REVIEW,false,1234567893_2",
  "CLM-904814,00481922,2026-11-12,1650.00,APPROVED,true,1234567893_3",
  "CLM-904815,00481923,2026-11-13,1762.25,DENIED,false,1234567893_4",
  "CLM-904816,00481924,2026-11-14,1874.50,VOIDED,true,1234567893_5",
].join("\n");

interface SampleFileGeneratorProps {
  contractId: string;
  clientCode: string;
  versionLabel: string;
  enabledFormats: SampleFormat[];
}

export const SampleFileGenerator = (props: SampleFileGeneratorProps) => {
  const { contractId, clientCode, versionLabel, enabledFormats } = props;
  const dispatch = useAppDispatch();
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

  const generate = (nextFormat: SampleFormat, triggerDownload: boolean) => {
    dispatch(setSampleFormat(nextFormat));
    dispatch(
      generateContractSample({
        contractId,
        format: nextFormat,
        rowCount,
        includeInvalidRow,
        seed,
        locale,
        triggerDownload,
      }),
    );
  };

  return (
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

        <SampleOptions />
      </div>

      {/* Output Sample Filename Bar */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#0b1324] px-3.5 py-2.5 text-xs">
        <span className="font-medium text-slate-300">
          Output Sample Filename:
        </span>
        <span className="font-mono text-xs font-semibold text-emerald-400">
          {lastFilename || `${clientCode}_CLAIMS_20261128_001.csv`}
        </span>
      </div>

      <FormatPicker
        selected={format}
        enabledFormats={enabledFormats}
        generating={generating}
        onSelect={(next) => generate(next, false)}
        onDownload={(next) => generate(next, true)}
      />

      {error && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Dark Preview Box */}
      <div className="mt-3.5 overflow-hidden rounded-xl bg-[#060b16] p-4">
        <pre className="max-h-60 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
          {generating
            ? "Generating sample rows..."
            : (previewText ?? DEFAULT_CSV_PREVIEW)}
        </pre>
      </div>
    </div>
  );
};
