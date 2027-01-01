import React from "react";
import type { LucideIcon } from "lucide-react";

export const navLinkClass = (isActive: boolean) =>
  `flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
    isActive
      ? "bg-brand-600 text-brand-foreground shadow-sm"
      : "text-slate-400 hover:bg-slate-900 hover:text-white"
  }`;

interface SidebarLinkLabelProps {
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
  count?: number;
}

// Icon, label and optional count shown inside a sidebar entry.
export const SidebarLinkLabel = (props: SidebarLinkLabelProps) => {
  const { icon: Icon, label, collapsed, count } = props;

  return (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="truncate">{label}</span>}
      </span>
      {!collapsed && count !== undefined && (
        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
          {count}
        </span>
      )}
    </>
  );
};
