import {
  ShieldCheck,
  Upload,
  Workflow,
  SlidersHorizontal
} from 'lucide-react';

export default function LandingWorkflow() {
  return (
    <section id="how-it-works" className="py-20 sm:py-24 bg-slate-50/70 border-b border-slate-200/80 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-16">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
            Effortless Workflow
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            From raw sample file to validated partner pipeline
          </h2>
          <p className="mt-3 text-base text-slate-600">
            No blank-page syndrome. Bootstrap a production-grade file contract in under three minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Step 01 */}
          <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
            <div className="flex items-center justify-between mb-6">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                STEP 01
              </span>
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-950 mb-2">
              Upload a Sample File
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              Drop an existing <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code> workbook, or <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> payload. Spec Genius automatically infers headers, column positions, data types, and Excel cell formats.
            </p>
            <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
              Auto-detects dates, currency, enums &amp; leading zeros
            </div>
          </div>

          {/* Step 02 */}
          <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
            <div className="flex items-center justify-between mb-6">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                STEP 02
              </span>
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-950 mb-2">
              Refine Rules &amp; Dual Notes
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              Reorder columns via drag-and-drop, enforce regex or min/max bounds, configure tokenized client filename rules, and attach separate <span className="text-amber-700 font-medium">Business</span> and <span className="text-indigo-700 font-medium">Technical</span> notes.
            </p>
            <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
              Safe immutable versions with breaking-change diffs
            </div>
          </div>

          {/* Step 03 */}
          <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
            <div className="flex items-center justify-between mb-6">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                STEP 03
              </span>
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-950 mb-2">
              Share, Generate &amp; Validate
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              Export polished Markdown/PDF documentation, download compliant test files in all three formats, and run pre-flight validation on incoming partner batches.
            </p>
            <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
              Row-by-row error reports in milliseconds
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
