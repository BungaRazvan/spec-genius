import React from "react";
import { Braces, Download, FileSpreadsheet, FileText } from "lucide-react";

import type { SampleFormat } from "./types";

const FORMATS = [
  {
    id: "csv",
    label: "CSV Preview",
    icon: FileText,
    downloadClass:
      "border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50",
  },
  {
    id: "xlsx",
    label: "Excel Sheet",
    icon: FileSpreadsheet,
    downloadClass:
      "bg-emerald-600 font-semibold text-white hover:bg-emerald-500",
  },
  {
    id: "json",
    label: "JSON Payload",
    icon: Braces,
    downloadClass: "bg-indigo-600 font-semibold text-white hover:bg-indigo-500",
  },
] as const;

interface FormatPickerProps {
  selected: SampleFormat;
  enabledFormats: SampleFormat[];
  generating: boolean;
  onSelect: (format: SampleFormat) => void;
  onDownload: (format: SampleFormat) => void;
}

export const FormatPicker = (props: FormatPickerProps) => {
  const { selected, enabledFormats, generating, onSelect, onDownload } = props;
  const isDisabled = (format: SampleFormat) =>
    !enabledFormats.includes(format) || generating;

  return (
    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
        {FORMATS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            disabled={isDisabled(id)}
            onClick={() => onSelect(id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
              selected === id
                ? "border border-slate-200 bg-white text-slate-900 shadow-2xs"
                : enabledFormats.includes(id)
                  ? "text-slate-600 hover:text-slate-900"
                  : "cursor-not-allowed text-slate-400"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        {FORMATS.map(({ id, downloadClass }) => (
          <button
            key={id}
            type="button"
            disabled={isDisabled(id)}
            onClick={() => onDownload(id)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40 ${downloadClass}`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>.{id}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
