import React from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { fetchMe, setActiveTenantSlug } from "@/store/auth/ducks";
import {
  selectActiveRole,
  selectActiveTenant,
  selectWorkspaces,
} from "@/store/auth/selectors";

export const WorkspaceSwitcher = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const activeTenant = useAppSelector(selectActiveTenant);
  const activeRole = useAppSelector(selectActiveRole);
  const workspaces = useAppSelector(selectWorkspaces);

  if (workspaces.length <= 1) {
    return null;
  }

  const handleWorkspaceChange = async (slug: string) => {
    if (!slug || slug === activeTenant?.slug) return;
    dispatch(setActiveTenantSlug(slug));
    await dispatch(fetchMe(slug));
    navigate("/contracts");
  };

  return (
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
  );
};
