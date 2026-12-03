import {
  ArrowRight,
  Sparkles,
  Eye
} from 'lucide-react';

type LandingCallToActionProps = {
  onEarlyAccess: () => void;
};

export default function LandingCallToAction({ onEarlyAccess }: LandingCallToActionProps) {
  return (
    <section className="py-20 sm:py-24 bg-slate-950 text-white relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(#6366f1 1px, transparent 1px)',
          backgroundSize: '28px 28px'
        }}
      />
      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-semibold mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Early Access Now Open</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
          Ready to make broken partner files a thing of the past?
        </h2>
        <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mb-9 leading-relaxed">
          Join data engineers, implementation leads, and operations teams standardizing their CSV, Excel, and JSON contracts with Spec Genius.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={() => onEarlyAccess()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-base shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <span>Request Early Access</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href="#live-demo"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-base border border-slate-700 transition-all"
          >
            <Eye className="w-4 h-4" />
            <span>Explore Live Demo Above</span>
          </a>
        </div>
      </div>
    </section>
  );
}
