import React from "react";

import { useAppSelector } from "@/lib/hooks";

import { selectSampleSelector } from "./selectors";

export const SamplePreview = () => {
  const { previewText, lastFilename, warnings, generating, error } =
    useAppSelector(selectSampleSelector);

  return (
    <>
      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {warnings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      <div className="mt-3.5 overflow-hidden rounded-xl bg-[#060b16] p-4">
        {previewText !== null && (
          <p className="mb-2 font-mono text-xs font-semibold text-emerald-400">
            {lastFilename}
          </p>
        )}
        <pre className="max-h-60 overflow-auto font-mono text-xs leading-relaxed text-slate-200">
          {generating
            ? "Generating sample rows..."
            : (previewText ?? "Choose Preview to see a sample.")}
        </pre>
      </div>
    </>
  );
};
