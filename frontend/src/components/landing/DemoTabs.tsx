import { FileText, ShieldCheck, Layers } from 'lucide-react';

import type { DemoTab } from './demoTypes';

const TABS = [
  { id: 'builder', label: '1. Visual Spec Builder', icon: Layers },
  { id: 'validator', label: '2. Live File Validator', icon: ShieldCheck },
  { id: 'doc', label: '3. Partner Spec Doc', icon: FileText },
] as const;

type DemoTabsProps = {
  activeTab: DemoTab;
  onSelectTab: (tab: DemoTab) => void;
};

export default function DemoTabs({ activeTab, onSelectTab }: DemoTabsProps) {
  return (
    <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onSelectTab(id)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === id
              ? 'bg-brand-600 text-brand-foreground shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
