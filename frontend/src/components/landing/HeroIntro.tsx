import { CheckCircle2, ArrowRight, Sparkles, Play } from 'lucide-react';

export default function HeroIntro({
  onEarlyAccess,
}: {
  onEarlyAccess: () => void;
}) {
  return (
    <div className="max-w-3xl mx-auto text-center">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold tracking-wide mb-6 shadow-2xs">
        <Sparkles className="w-3.5 h-3.5 text-brand-700" />
        <span>Data Contracts for CSV, Excel &amp; JSON</span>
      </div>

      <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold text-slate-950 tracking-tight leading-[1.08] mb-6">
        Stop broken spreadsheets from{' '}
        <span className="text-brand-700">breaking your imports.</span>
      </h1>

      <p className="text-base sm:text-lg lg:text-xl text-slate-600 leading-relaxed mb-8 max-w-2xl mx-auto">
        Turn a sample file into clear field rules, add business meaning and
        technical instructions, then preview how the finished spec guides
        partners.
      </p>

      {/* Primary & Secondary CTAs */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-5">
        <a
          href="#live-demo"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-hover text-brand-foreground font-semibold text-sm sm:text-base shadow-md shadow-brand-600/20 transition-all"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Try Interactive Spec Demo</span>
        </a>
        <button
          onClick={() => onEarlyAccess()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm sm:text-base border border-slate-300 shadow-2xs transition-all cursor-pointer"
        >
          <span>Start free trial</span>
          <ArrowRight className="w-4 h-4 text-slate-500" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 font-medium">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          No-code visual table builder
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Exports .csv, .xlsx, .json &amp; PDF
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Built for Finance &amp; Healthcare ops
        </span>
      </div>
    </div>
  );
}
