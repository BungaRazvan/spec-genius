import { XCircle } from 'lucide-react';

import { BROKEN_FILE_REPORT } from './validationReports';

export default function BrokenReport() {
  return (
    <div>
      <div className="px-5 py-4 bg-rose-50/90 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <XCircle className="w-5 h-5 text-rose-600" />
          <div>
            <div className="text-sm font-bold text-rose-950">
              Validation Failed • 4 Blocking Contract Violations
            </div>
            <div className="text-xs font-mono text-rose-700">
              File: {BROKEN_FILE_REPORT.fileName} (
              {BROKEN_FILE_REPORT.rowsScanned.toLocaleString()} rows scanned)
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-rose-600 text-white">
          REJECTED
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {BROKEN_FILE_REPORT.errors.map((err, idx) => (
          <div
            key={idx}
            className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-slate-900 text-white text-[11px]">
                  {err.row}
                </span>
                <code className="font-mono font-semibold text-indigo-700">
                  {err.field}
                </code>
                <span className="text-slate-400">→</span>
                <code className="font-mono bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded">
                  {err.value}
                </code>
              </div>
              <p className="text-slate-600">{err.issue}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
