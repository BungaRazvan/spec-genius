import { CheckCircle2, AlertTriangle, ShieldCheck, Play } from 'lucide-react';

import type { ValidationState } from './demoTypes';

type ValidatorControlsProps = {
  validatorState: ValidationState;
  runValidationSimulation: (target: 'broken' | 'clean') => void;
};

export default function ValidatorControls({
  validatorState,
  runValidationSimulation,
}: ValidatorControlsProps) {
  return (
    <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold mb-2">
        <ShieldCheck className="w-4 h-4" />
        <span>Pre-Flight Contract Gate</span>
      </div>
      <h3 className="text-lg font-bold text-slate-950 mb-2">
        Catch partner file errors before ingestion
      </h3>
      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
        Test how Spec Genius validates incoming filenames, Excel date traps,
        missing amounts, and invalid enums in milliseconds.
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
              <div className="text-xs font-bold">Run Broken Partner File</div>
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
              <div className="text-xs font-bold">Run Compliant Sample File</div>
              <div className="text-[11px] font-mono text-slate-500">
                ACME_CLAIMS_20261128_001.csv
              </div>
            </div>
          </div>
          <Play className="w-4 h-4 text-emerald-600 shrink-0" />
        </button>
      </div>
    </div>
  );
}
