import React, { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import {
  fetchWorkspaceMembers,
  fetchWorkspaceTeams,
} from "../store/auth/ducks";
import {
  selectActiveTenant,
  selectSupportsTeams,
} from "../store/auth/selectors";
import { fetchContracts, fetchParties } from "../store/contracts/ducks";
import { Sidebar } from "./Sidebar";

export const Layout: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeTenant = useAppSelector(selectActiveTenant);
  const supportsTeams = useAppSelector(selectSupportsTeams);

  useEffect(() => {
    if (!activeTenant) return;
    dispatch(fetchParties());
    dispatch(fetchContracts(null));
    dispatch(fetchWorkspaceMembers());

    if (supportsTeams) {
      dispatch(fetchWorkspaceTeams());
    }
  }, [activeTenant?.slug, supportsTeams, dispatch]);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};
