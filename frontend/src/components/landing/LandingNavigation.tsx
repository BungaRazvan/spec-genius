import { useState } from 'react';
import {
  FileSpreadsheet,
  ArrowRight,
  X,
  Menu
} from 'lucide-react';

type LandingNavigationProps = {
  onEarlyAccess: () => void;
};

export default function LandingNavigation({
  onEarlyAccess,
}: LandingNavigationProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo Mark & Wordmark */}
        <a href="#" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-brand-foreground shadow-sm shadow-brand-600/20 group-hover:bg-brand-hover transition-colors">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-950 tracking-tight text-lg">
              Spec Genius
            </span>
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider bg-slate-100 text-slate-600 rounded border border-slate-200">
              v1.3
            </span>
          </div>
        </a>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#live-demo" className="hover:text-slate-950 transition-colors">
            Live Demo
          </a>
          <a href="#how-it-works" className="hover:text-slate-950 transition-colors">
            How It Works
          </a>
          <a href="#features" className="hover:text-slate-950 transition-colors">
            Capabilities
          </a>
          <a href="#industries" className="hover:text-slate-950 transition-colors">
            For Teams
          </a>
        </nav>

        {/* Desktop Right CTAs */}
        <div className="hidden md:flex items-center gap-3">
          <a
            href="/login"
            className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
          >
            Sign In
          </a>
          <button
            onClick={() => onEarlyAccess()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-hover text-brand-foreground text-sm font-semibold shadow-sm shadow-brand-600/20 transition-all cursor-pointer"
          >
            <span>Start free trial</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-5 space-y-3">
          <a
            href="#live-demo"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700"
          >
            Live Demo
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700"
          >
            How It Works
          </a>
          <a
            href="#features"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700"
          >
            Capabilities
          </a>
          <a
            href="#industries"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700"
          >
            For Teams
          </a>
          <a href="/login" className="block py-2 text-sm font-medium text-slate-700">
            Sign In
          </a>
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onEarlyAccess();
              }}
              className="w-full py-2.5 rounded-lg bg-brand-600 text-brand-foreground text-sm font-semibold"
            >
              Start free trial
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
