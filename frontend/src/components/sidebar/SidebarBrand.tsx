import React from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

interface SidebarBrandProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const SidebarBrand = ({ collapsed, onToggle }: SidebarBrandProps) => (
  <div
    className={`flex items-center px-1.5 pt-1 ${
      collapsed ? "justify-center" : "justify-between"
    }`}
  >
    {!collapsed && (
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-sm">
          SG
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            SpecGenius
          </div>
          <div className="truncate text-[10px] text-slate-400">
            Enterprise Data Contracts
          </div>
        </div>
      </div>
    )}
    <button
      type="button"
      onClick={onToggle}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/80 hover:text-white"
    >
      {collapsed ? (
        <PanelLeftOpen className="h-4 w-4" />
      ) : (
        <PanelLeftClose className="h-4 w-4" />
      )}
    </button>
  </div>
);
