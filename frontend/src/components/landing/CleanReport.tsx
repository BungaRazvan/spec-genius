import { CheckCircle2, Check } from 'lucide-react';

import { CLEAN_FILE_REPORT } from './validationReports';

export default function CleanReport() {
  return (
    <div>
      <div className="px-5 py-4 bg-emerald-50/90 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <div>
            <div className="text-sm font-bold text-emerald-950">
              100% Contract Compliant • Ready for Ingestion
            </div>
            <div className="text-xs font-mono text-emerald-700">
              File: {CLEAN_FILE_REPORT.fileName} (
              {CLEAN_FILE_REPORT.rowsScanned.toLocaleString()} rows verified)
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-600 text-white">
          PASSED
        </span>
      </div>

      <div className="p-6 space-y-3 text-xs">
        <div className="flex items-center justify-between py-2 border-b border-slate-100">
          <span className="text-slate-600 font-medium">
            Filename Pattern Check
          </span>
          <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Matched
            ACME_CLAIMS_20261128_001.csv
          </span>
        </div>
        <div className="flex items-center justify-between py-2 border-b border-slate-100">
          <span className="text-slate-600 font-medium">
            Header Order &amp; Required Columns
          </span>
          <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> 5 / 5 Columns Verified
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-slate-600 font-medium">
            Type, Date &amp; Enum Constraints
          </span>
          <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> 0 Violations across 1,420 rows
          </span>
        </div>
      </div>
    </div>
  );
}
