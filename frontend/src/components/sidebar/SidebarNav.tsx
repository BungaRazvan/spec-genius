import React from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  CalendarDays,
  FolderKanban,
  Settings,
  SlidersHorizontal,
} from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectCanManageAiProviders,
  selectCanManageTenantSettings,
  selectCanViewDeliveryCalendar,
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
  const canViewCalendar = useAppSelector(selectCanViewDeliveryCalendar);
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

      <NavLink {...linkProps("/parties", "Clients & Partners")}>
        <SidebarLinkLabel
          icon={Building2}
          label="Clients & Partners"
          collapsed={collapsed}
          count={parties.length}
        />
      </NavLink>

      {canViewCalendar && (
        <NavLink {...linkProps("/calendar", "Delivery Calendar")}>
          <SidebarLinkLabel
            icon={CalendarDays}
            label="Delivery Calendar"
            collapsed={collapsed}
          />
        </NavLink>
      )}

      {(canManageAi || (supportsSsoAndBranding && canManageTenantSettings)) && (
        <NavLink {...linkProps("/settings", "Enterprise Settings")}>
          <SidebarLinkLabel
            icon={Settings}
            label="Enterprise Settings"
            collapsed={collapsed}
          />
        </NavLink>
      )}
    </nav>
  );
};
