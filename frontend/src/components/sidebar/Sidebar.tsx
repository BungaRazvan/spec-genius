import React, { useState } from "react";

import { SidebarBrand } from "./SidebarBrand";
import { SidebarFooter } from "./SidebarFooter";
import { SidebarNav } from "./SidebarNav";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

export const Sidebar: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col justify-between border-r border-slate-800 bg-slate-950 text-slate-300 transition-[width] ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      <div className="space-y-5 overflow-y-auto p-3">
        <SidebarBrand
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
        {!collapsed && <WorkspaceSwitcher />}
        <SidebarNav collapsed={collapsed} />
      </div>

      <SidebarFooter collapsed={collapsed} />
    </aside>
  );
};
