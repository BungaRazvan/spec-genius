import type { ValidationState } from './demoTypes';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Play,
  Check
} from 'lucide-react';

const BROKEN_FILE_REPORT = {
  fileName: 'acme_claims_nov28.csv',
  expectedPattern: 'ACME_CLAIMS_20261128_001.csv',
  rowsScanned: 1420,
  status: 'failed',
  errors: [
    {
      row: 'Filename',
      field: 'file_pattern',
      value: 'acme_claims_nov28.csv',
      issue: 'Does not match {client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv'
    },
    {
      row: 'Row 14',
      field: 'service_date',
      value: '"11/28/26"',
      issue: 'Invalid date format. Expected strict ISO YYYY-MM-DD'
    },
    {
      row: 'Row 22',
      field: 'billed_amount',
      value: 'null / empty',
      issue: 'Required field missing value (min: 0.01)'
    },
    {
      row: 'Row 89',
      field: 'claim_status',
      value: '"PAID"',
      issue: 'Value not in allowed enum [PENDING, APPROVED, DENIED]'
    }
  ]
};

const CLEAN_FILE_REPORT = {
  fileName: 'ACME_CLAIMS_20261128_001.csv',
  expectedPattern: 'ACME_CLAIMS_20261128_001.csv',
  rowsScanned: 1420,
  status: 'passed',
  errors: []
};

type LiveFileValidatorProps = {
  validatorState: ValidationState;
  runValidationSimulation: (target: 'broken' | 'clean') => void;
  scanProgress: number;
};

export default function LiveFileValidator({
  validatorState,
  runValidationSimulation,
  scanProgress,
}: LiveFileValidatorProps) {
  return (
    <div className="p-6 sm:p-8 bg-slate-50/60">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Panel */}
        <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Pre-Flight Contract Gate</span>
          </div>
          <h3 className="text-lg font-bold text-slate-950 mb-2">
            Catch partner file errors before ingestion
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
            Test how Spec Genius validates incoming filenames, Excel date traps, missing amounts, and invalid enums in milliseconds.
          </p>

          <div className="space-y-2.5">
            <button
              onClick={() => runValidationSimulation('broken')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                validatorState === 'broken'
                  ? 'bg-rose-50/80 border-rose-300 text-rose-950 shadow-2xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">
                    Run Broken Partner File
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    acme_claims_nov28.csv (4 errors)
                  </div>
                </div>
              </div>
              <Play className="w-4 h-4 text-rose-600 shrink-0" />
            </button>

            <button
              onClick={() => runValidationSimulation('clean')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                validatorState === 'clean'
                  ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 shadow-2xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">
                    Run Compliant Sample File
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    ACME_CLAIMS_20261128_001.csv
                  </div>
                </div>
              </div>
              <Play className="w-4 h-4 text-emerald-600 shrink-0" />
            </button>
          </div>
        </div>

        {/* Right Validation Report Output */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          {validatorState === 'scanning' ? (
            <div className="p-12 text-center">
              <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto mb-4" />
              <div className="text-sm font-semibold text-slate-900 mb-1">
                Validating schema, regex rules &amp; filename pattern...
              </div>
              <div className="w-48 h-1.5 bg-slate-100 rounded-full mx-auto overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
            </div>
          ) : validatorState === 'broken' ? (
            <div>
              <div className="px-5 py-4 bg-rose-50/90 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <XCircle className="w-5 h-5 text-rose-600" />
                  <div>
                    <div className="text-sm font-bold text-rose-950">
                      Validation Failed • 4 Blocking Contract Violations
                    </div>
                    <div className="text-xs font-mono text-rose-700">
                      File: {BROKEN_FILE_REPORT.fileName} ({BROKEN_FILE_REPORT.rowsScanned.toLocaleString()} rows scanned)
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
          ) : (
            <div>
              <div className="px-5 py-4 bg-emerald-50/90 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <div>
                    <div className="text-sm font-bold text-emerald-950">
                      100% Contract Compliant • Ready for Ingestion
                    </div>
                    <div className="text-xs font-mono text-emerald-700">
                      File: {CLEAN_FILE_REPORT.fileName} ({CLEAN_FILE_REPORT.rowsScanned.toLocaleString()} rows verified)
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
                    <Check className="w-3.5 h-3.5" /> Matched ACME_CLAIMS_20261128_001.csv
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
          )}
        </div>
      </div>
    </div>
  );
}
