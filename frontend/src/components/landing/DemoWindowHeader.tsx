import DemoTabs from './DemoTabs';
import type { DemoTab } from './demoTypes';

type DemoWindowHeaderProps = {
  activeTab: DemoTab;
  onSelectTab: (tab: DemoTab) => void;
};

export default function DemoWindowHeader({
  activeTab,
  onSelectTab,
}: DemoWindowHeaderProps) {
  return (
    <div className="bg-slate-950 text-white px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-800">
      <div className="flex items-center gap-3">
        {/* Traffic lights */}
        <div className="hidden sm:flex items-center gap-1.5 mr-1">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            ACME HEALTH
          </span>
          <span className="font-semibold text-sm sm:text-base text-white">
            Healthcare Claims Ingest
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            v1.3.0-live
          </span>
        </div>
      </div>

      <DemoTabs activeTab={activeTab} onSelectTab={onSelectTab} />
    </div>
  );
}
