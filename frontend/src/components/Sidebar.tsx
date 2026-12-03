import React, { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  FolderKanban,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import {
  fetchMe,
  logoutUser,
  setActiveTenantSlug,
} from "../store/auth/ducks";
import {
  selectCanManageTenantSettings,
  selectActiveRole,
  selectActiveTenant,
  selectAuthError,
  selectCurrentUser,
  selectSupportsSsoAndBranding,
  selectWorkspaces,
} from "../store/auth/selectors";
import {
  selectContracts,
  selectParties,
  selectRouteContract,
} from "../store/contracts/selectors";

export const Sidebar: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const user = useAppSelector(selectCurrentUser);
  const activeTenant = useAppSelector(selectActiveTenant);
  const activeRole = useAppSelector(selectActiveRole);
  const canManageTenantSettings = useAppSelector(
    selectCanManageTenantSettings,
  );
  const supportsSsoAndBranding = useAppSelector(
    selectSupportsSsoAndBranding,
  );
  const workspaces = useAppSelector(selectWorkspaces);
  const contracts = useAppSelector(selectContracts);
  const parties = useAppSelector(selectParties);
  const authError = useAppSelector(selectAuthError);
  const routeContractId = pathname.startsWith("/contracts/")
    ? pathname.split("/")[2]
    : null;
  const activeContract = useAppSelector(
    selectRouteContract(routeContractId),
  );
  const isWorkspaceActive = Boolean(routeContractId);

  const handleWorkspaceChange = async (slug: string) => {
    if (!slug || slug === activeTenant?.slug) return;
    dispatch(setActiveTenantSlug(slug));
    await dispatch(fetchMe(slug));
    navigate("/contracts");
  };

  const handleLogout = async () => {
    const result = await dispatch(logoutUser());
    if (logoutUser.fulfilled.match(result)) navigate("/login");
  };

  const navLinkClass = (isActive: boolean) =>
    `flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
      isActive
        ? "bg-indigo-600 text-white shadow-sm"
        : "text-slate-400 hover:bg-slate-900 hover:text-white"
    }`;

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col justify-between border-r border-slate-800 bg-slate-950 text-slate-300 transition-[width] ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      <div className="space-y-5 overflow-y-auto p-3">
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
            onClick={() => setCollapsed((value) => !value)}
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

        {!collapsed && workspaces.length > 1 && (
          <div>
            <label
              htmlFor="active-workspace"
              className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Workspace
            </label>
            <select
              id="active-workspace"
              aria-label="Active workspace"
              value={activeTenant?.slug ?? ""}
              onChange={(event) => handleWorkspaceChange(event.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              {workspaces.map((workspace) => (
                <option key={workspace.tenant.id} value={workspace.tenant.slug}>
                  {workspace.tenant.name}
                </option>
              ))}
            </select>
            {activeRole && (
              <div className="mt-1 px-1 text-[10px] capitalize text-slate-500">
                Role: {activeRole}
              </div>
            )}
          </div>
        )}

        <nav className="space-y-1">
          <NavLink
            to="/contracts"
            end
            {...(collapsed ? { title: "Contracts Directory" } : {})}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <FolderKanban className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Contracts Directory</span>}
            </span>
            {!collapsed && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                {contracts.length}
              </span>
            )}
          </NavLink>

          <button
            type="button"
            onClick={() =>
              navigate(
                activeContract ? `/contracts/${activeContract.id}` : "/contracts",
              )
            }
            {...(collapsed ? { title: "Spec Workspace" } : {})}
            className={`${navLinkClass(isWorkspaceActive)} text-left`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Spec Workspace</span>}
            </span>
          </button>

          <NavLink
            to="/parties"
            {...(collapsed ? { title: "Clients & Partners" } : {})}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Building2 className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Clients &amp; Partners</span>}
            </span>
            {!collapsed && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                {parties.length}
              </span>
            )}
          </NavLink>

          {supportsSsoAndBranding && canManageTenantSettings && (
            <NavLink
              to="/settings"
              {...(collapsed ? { title: "Enterprise Settings" } : {})}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Settings className="h-4 w-4 shrink-0" />
                {!collapsed && (
                  <span className="truncate">Enterprise Settings</span>
                )}
              </span>
            </NavLink>
          )}
        </nav>
      </div>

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
    </aside>
  );
};
