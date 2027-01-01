import React from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectSupportsSsoAndBranding,
} from "@/store/auth/selectors";

interface SidebarBrandProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const SidebarBrand = ({ collapsed, onToggle }: SidebarBrandProps) => {
  const tenant = useAppSelector(selectActiveTenant);
  const supportsBranding = useAppSelector(selectSupportsSsoAndBranding);
  const monogram = supportsBranding ? tenant?.branding?.logo_initials : "";

  return (
  <div
    className={`flex items-center px-1.5 pt-1 ${
      collapsed ? "justify-center" : "justify-between"
    }`}
  >
    {!collapsed && (
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-brand-foreground shadow-sm">
          {monogram || "SG"}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            {monogram ? tenant?.name : "SpecGenius"}
          </div>
          <div className="truncate text-[10px] text-slate-400">
            {monogram ? "SpecGenius" : "Enterprise Data Contracts"}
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
};
