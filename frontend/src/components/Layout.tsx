import React, { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { fetchWorkspaceMembers, fetchWorkspaceTeams } from "@/store/auth/ducks";
import {
  selectActiveRole,
  selectActiveTenant,
  selectSupportsTeams,
} from "@/store/auth/selectors";
import { fetchContracts, fetchParties } from "@/store/contracts/thunks";
import { PlanBanner } from "./PlanBanner";
import { Sidebar } from "./sidebar/Sidebar";

export const Layout: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeTenant = useAppSelector(selectActiveTenant);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const role = useAppSelector(selectActiveRole);

  useEffect(() => {
    if (!activeTenant) return;
    dispatch(fetchParties());
    dispatch(fetchContracts(null));
    dispatch(fetchWorkspaceMembers());

    if (supportsTeams) {
      dispatch(fetchWorkspaceTeams());
    }
  }, [activeTenant?.slug, supportsTeams, dispatch]);

  if (activeTenant?.needs_setup && role === "owner") {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        <PlanBanner />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
