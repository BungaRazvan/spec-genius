import {
  CheckCircle2,
  XCircle,
  X
} from 'lucide-react';

export default function LandingProblemSolution() {
  return (
    <section className="py-20 sm:py-24 bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-14">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
            Why Teams Switch
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            Why teams ditch Word docs &amp; endless Slack threads
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Static specification documents rot the moment you email them. Spec Genius turns your data rules into an executable contract.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {/* The Old Way */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-7 sm:p-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold mb-5">
              <XCircle className="w-3.5 h-3.5" />
              <span>The Old Way • Static Docs &amp; Broken Batches</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-4">
              Tribal knowledge, manual QA, and silent Excel corruption
            </h3>
            <ul className="space-y-4 text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Outdated Word &amp; Confluence tables:</strong> Partners build against v1 while your ingestion pipeline expects v3.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Spreadsheet formatting traps:</strong> Excel strips leading zeros from IDs, mangles ISO dates, and injects currency symbols.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Weeks of back-and-forth emails:</strong> Engineers manually inspect failed CSVs and write custom QA scripts per client.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Mixed audience confusion:</strong> Ops analysts drown in regex while developers miss critical SLA business rules.
                </span>
              </li>
            </ul>
          </div>

          {/* The Spec Genius Way */}
          <div className="rounded-2xl border-2 border-indigo-600/20 bg-gradient-to-b from-indigo-50/40 via-white to-white p-7 sm:p-8 shadow-lg shadow-indigo-950/5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>The Spec Genius Way • Living Data Contracts</span>
            </div>
            <h3 className="text-xl font-bold text-slate-950 mb-4">
              One visual source of truth for docs, templates, and validation
            </h3>
            <ul className="space-y-4 text-sm text-slate-700">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-950">Visual spreadsheet-style contract builder:</strong> Drag-and-drop columns, toggle required fields, and set rules without writing JSON Schema.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-950">1-Click valid &amp; edge-case sample files:</strong> Give partners compliant <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code>, and <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> templates on day one.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-950">Automated pre-flight file checker:</strong> Pinpoint exact row numbers, invalid dates, and bad filenames before data hits your database.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-950">Dual Business &amp; Technical tracks:</strong> Toggle clean partner views between Business SLAs and Engineering parser specs.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
