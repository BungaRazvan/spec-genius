import React from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { logoutUser } from "@/store/auth/ducks";
import { selectAuthError, selectCurrentUser } from "@/store/auth/selectors";

export const SidebarFooter = ({ collapsed }: { collapsed: boolean }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser);
  const authError = useAppSelector(selectAuthError);

  const handleLogout = async () => {
    const result = await dispatch(logoutUser());
    if (logoutUser.fulfilled.match(result)) navigate("/login");
  };

  return (
    <div className="space-y-2 border-t border-slate-800/80 p-3">
      {authError && !collapsed && (
        <div
          role="alert"
          className="rounded-md border border-red-900/50 bg-red-950/50 px-2 py-1.5 text-xs text-red-300"
        >
          {authError}
        </div>
      )}
      {!collapsed && (
        <div className="min-w-0 px-1.5 py-1">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-white">
              {user?.name || "User"}
            </div>
            <div className="truncate text-[10px] text-slate-400">
              {user?.email}
            </div>
          </div>
        </div>
      )}
      <ThemeToggle
        showLabel={!collapsed}
        className="w-full px-2.5 text-xs font-medium text-slate-400 transition hover:bg-slate-900 hover:text-white"
      />
      <button
        type="button"
        onClick={handleLogout}
        {...(collapsed ? { title: "Sign out" } : {})}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-400 transition hover:bg-slate-900 hover:text-white"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        {!collapsed && "Sign out"}
      </button>
    </div>
  );
};
