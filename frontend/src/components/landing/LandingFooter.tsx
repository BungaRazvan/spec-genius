import {
  FileSpreadsheet,
  Workflow
} from 'lucide-react';

type LandingFooterProps = {
  onEarlyAccess: () => void;
};

export default function LandingFooter({ onEarlyAccess }: LandingFooterProps) {
  return (
    <footer className="bg-white border-t border-slate-200 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-brand-foreground">
            <FileSpreadsheet className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-950 tracking-tight">
            Spec Genius
          </span>
          <span className="text-xs text-slate-400 ml-2">
            © {new Date().getFullYear()} Spec Genius. All rights reserved.
          </span>
        </div>

        <div className="flex items-center gap-6 text-xs font-medium text-slate-500">
          <a href="#live-demo" className="hover:text-slate-900 transition-colors">
            Interactive Demo
          </a>
          <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
            Workflow
          </a>
          <a href="#features" className="hover:text-slate-900 transition-colors">
            Capabilities
          </a>
          <button
            onClick={() => onEarlyAccess()}
            className="text-brand-700 hover:text-brand-700 font-semibold cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    </footer>
  );
}
