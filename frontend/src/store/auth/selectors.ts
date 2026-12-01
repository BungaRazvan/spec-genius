import { createSelector } from "@reduxjs/toolkit";
import type { AuthWorkspaceState } from "./ducks";

type AuthRootState = { auth: AuthWorkspaceState };

const selectAuthState = (state: AuthRootState) => state.auth;

export const selectCurrentUser = (state: AuthRootState) => state.auth.user;
export const selectActiveTenant = (state: AuthRootState) =>
  state.auth.activeTenant;
export const selectActiveRole = (state: AuthRootState) => state.auth.activeRole;
export const selectHasPermission =
  (permission: string) => (state: AuthRootState) =>
    state.auth.permissions.includes(permission);
export const selectHasFeature = (feature: string) => (state: AuthRootState) =>
  Boolean(state.auth.features[feature]);
export const selectWorkspaceOptions = (state: AuthRootState) =>
  state.auth.options;

export const selectWorkspaces = createSelector(
  [selectAuthState],
  (auth) => auth.workspaces,
);

export const selectWorkspaceTeams = createSelector(
  [selectAuthState],
  (auth) => auth.teams,
);

export const selectWorkspaceMembers = createSelector(
  [selectAuthState],
  (auth) => auth.members,
);

export const selectSupportsTeams = (state: AuthRootState) =>
  Boolean(state.auth.features.teams);
export const selectSupportsSsoAndBranding = (state: AuthRootState) =>
  Boolean(state.auth.features.sso_branding);
export const selectCanManageTenantSettings = (state: AuthRootState) =>
  state.auth.permissions.includes("accounts.update_tenant_settings");
export const selectCanEditInTenant = (state: AuthRootState) =>
  state.auth.permissions.includes("accounts.edit_content");
export const selectCanViewContract = (state: AuthRootState) =>
  state.auth.permissions.includes("contracts.view_contract");
export const selectCanCreateContract = (state: AuthRootState) =>
  state.auth.permissions.includes("contracts.create_contract");
export const selectCanEditContract = (state: AuthRootState) =>
  state.auth.permissions.includes("contracts.edit_contract");
export const selectCanDeleteContract = (state: AuthRootState) =>
  state.auth.permissions.includes("contracts.delete_contract");
