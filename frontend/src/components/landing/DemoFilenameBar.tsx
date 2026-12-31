import { FileCode2 } from "lucide-react";

export default function DemoFilenameBar() {
  return (
    <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-semibold text-slate-700 flex items-center gap-1.5">
          <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
          Filename Pattern:
        </span>
        <code className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-indigo-700 font-medium">
          {"{client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv"}
        </code>
      </div>
      <div className="flex items-center gap-2 text-slate-500">
        <span>Example output:</span>
        <code className="font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
          ACME_CLAIMS_20261128_001.csv
        </code>
      </div>
    </div>
  );
}
