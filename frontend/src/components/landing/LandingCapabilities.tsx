import {
  Sparkles,
  ShieldCheck,
  GitBranch,
  Download,
  Upload,
  Briefcase,
  Terminal
} from 'lucide-react';

export default function LandingCapabilities() {
  return (
    <section id="features" className="py-20 sm:py-24 bg-white border-b border-slate-200/80 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-16">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
            Purpose-Built Capabilities
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            Everything needed to govern file &amp; JSON contracts
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Designed specifically for the messy realities of multi-sheet Excel workbooks, batch CSV drops, and partner JSON payloads.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              Auto-Schema Inference
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Upload any sample CSV, Excel sheet, or JSON file to instantly infer field names, types, nullability, and Excel <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">@</code> text formats.
            </p>
          </div>

          {/* Card 2 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              Dual Business &amp; Technical Notes
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Keep SLA cutoff rules separate from parser encoding rules. Partners filter documentation by Business View, Technical View, or Both.
            </p>
          </div>

          {/* Card 3 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <Terminal className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              Tokenized Client File Naming
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Enforce standardized batch filenames like <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">{'{client_code}_{YYYYMMDD}.csv'}</code> with automatic regex compilation and validation.
            </p>
          </div>

          {/* Card 4 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              1-Click Sample &amp; Edge-Case Files
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Generate synthetic compliant <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code>, or <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> templates—or intentionally broken fixtures for QA testing.
            </p>
          </div>

          {/* Card 5 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              Pre-Flight Partner File Validator
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Audit incoming files against column order, required rules, date formats, and enum lists with exact row-and-cell error diagnostics.
            </p>
          </div>

          {/* Card 6 */}
          <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
              <GitBranch className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-950 mb-2">
              Breaking vs. Additive Version Diffs
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Publish immutable spec versions with automatic visual schema diffs that flag breaking column changes and generate partner migration guides.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
