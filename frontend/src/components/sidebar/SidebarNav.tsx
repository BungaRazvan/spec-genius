import React from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  CreditCard,
  FolderKanban,
  MessagesSquare,
  Settings,
  SlidersHorizontal,
} from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectCanManageAiProviders,
  selectCanManageBilling,
  selectCanManageTenantSettings,
  selectSupportsSsoAndBranding,
} from "@/store/auth/selectors";
import {
  selectContracts,
  selectParties,
  selectRouteContract,
} from "@/store/contracts/selectors";

import { navLinkClass, SidebarLinkLabel } from "./SidebarLink";

export const SidebarNav = ({ collapsed }: { collapsed: boolean }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const canManageTenantSettings = useAppSelector(selectCanManageTenantSettings);
  const supportsSsoAndBranding = useAppSelector(selectSupportsSsoAndBranding);
  const canManageAi = useAppSelector(selectCanManageAiProviders);
  const canManageBilling = useAppSelector(selectCanManageBilling);
  const contracts = useAppSelector(selectContracts);
  const parties = useAppSelector(selectParties);

  const routeContractId = pathname.startsWith("/contracts/")
    ? pathname.split("/")[2]
    : null;
  const activeContract = useAppSelector(selectRouteContract(routeContractId));

  const linkProps = (to: string, label: string) => ({
    to,
    title: collapsed ? label : undefined,
    className: ({ isActive }: { isActive: boolean }) => navLinkClass(isActive),
  });

  return (
    <nav className="space-y-1">
      <NavLink {...linkProps("/contracts", "Contracts Directory")} end>
        <SidebarLinkLabel
          icon={FolderKanban}
          label="Contracts Directory"
          collapsed={collapsed}
          count={contracts.length}
        />
      </NavLink>

      <button
        type="button"
        onClick={() =>
          navigate(
            activeContract ? `/contracts/${activeContract.id}` : "/contracts",
          )
        }
        title={collapsed ? "Spec Workspace" : undefined}
        className={`${navLinkClass(Boolean(routeContractId))} text-left`}
      >
        <SidebarLinkLabel
          icon={SlidersHorizontal}
          label="Spec Workspace"
          collapsed={collapsed}
        />
      </button>

      <NavLink {...linkProps("/reviews", "Reviews")}>
        <SidebarLinkLabel
          icon={MessagesSquare}
          label="Reviews"
          collapsed={collapsed}
        />
      </NavLink>

      <NavLink {...linkProps("/parties", "Clients & Partners")}>
        <SidebarLinkLabel
          icon={Building2}
          label="Clients & Partners"
          collapsed={collapsed}
          count={parties.length}
        />
      </NavLink>

      {canManageBilling && (
        <NavLink {...linkProps("/billing", "Plan & Members")}>
          <SidebarLinkLabel
            icon={CreditCard}
            label="Plan & Members"
            collapsed={collapsed}
          />
        </NavLink>
      )}

      {(canManageAi || (supportsSsoAndBranding && canManageTenantSettings)) && (
        <NavLink {...linkProps("/settings", "Workspace Settings")}>
          <SidebarLinkLabel
            icon={Settings}
            label="Workspace Settings"
            collapsed={collapsed}
          />
        </NavLink>
      )}
    </nav>
  );
};
