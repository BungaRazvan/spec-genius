import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "../../store";

const selectAuthState = (state: RootState) => state.auth;

export const selectCurrentUser = (state: RootState) => state.auth.user;

export const selectActiveTenant = (state: RootState) => state.auth.activeTenant;

export const selectActiveRole = (state: RootState) => state.auth.activeRole;

export const selectAuthStatus = (state: RootState) => state.auth.status;

export const selectAuthError = (state: RootState) => state.auth.error;

export const selectWorkspaceCreateRequestId = (state: RootState) =>
  state.auth.workspaceCreateRequestId;

export const selectSettingsAreSaving = (state: RootState) =>
  state.auth.settingsRequestId !== null;

export const selectHasPermission = (permission: string) => (state: RootState) =>
  state.auth.permissions.includes(permission);

export const selectHasFeature = (feature: string) => (state: RootState) =>
  Boolean(state.auth.features[feature]);

export const selectWorkspaceOptions = (state: RootState) => state.auth.options;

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

export const selectSupportsTeams = (state: RootState) =>
  Boolean(state.auth.features.teams);

export const selectSupportsSsoAndBranding = (state: RootState) =>
  Boolean(state.auth.features.sso_branding);

export const selectCanManageTenantSettings = (state: RootState) =>
  state.auth.permissions.includes("accounts.update_tenant_settings");

export const selectCanEditInTenant = (state: RootState) =>
  state.auth.permissions.includes("accounts.edit_content");

export const selectCanViewContract = (state: RootState) =>
  state.auth.permissions.includes("contracts.view_contract");

export const selectCanCreateContract = (state: RootState) =>
  state.auth.permissions.includes("contracts.create_contract");

export const selectCanEditContract = (state: RootState) =>
  state.auth.permissions.includes("contracts.edit_contract");

export const selectCanDeleteContract = (state: RootState) =>
  state.auth.permissions.includes("contracts.delete_contract");

export const selectCanManageAiProviders = (state: RootState) =>
  state.auth.permissions.includes("accounts.manage_ai_providers");

export const selectCanGenerateSample = (state: RootState) =>
  state.auth.permissions.includes("contracts.generate_sample");

export const selectCanValidateFile = (state: RootState) =>
  state.auth.permissions.includes("contracts.validate_file");

export const selectCanViewDataModel = (state: RootState) =>
  state.auth.permissions.includes("contracts.view_data_model");

export const selectCanEditDataModel = (state: RootState) =>
  state.auth.permissions.includes("contracts.edit_data_model");

export const selectCanViewDeliveryProfiles = (state: RootState) =>
  state.auth.permissions.includes("contracts.view_delivery_profiles");

export const selectCanEditDeliveryProfiles = (state: RootState) =>
  state.auth.permissions.includes("contracts.edit_delivery_profiles");

export const selectCanViewDeliveryCalendar = (state: RootState) =>
  state.auth.permissions.includes("contracts.view_delivery_calendar");

export const selectCanViewWorkflow = (state: RootState) =>
  state.auth.permissions.includes("contracts.view_workflow");

export const selectCanEditWorkflow = (state: RootState) =>
  state.auth.permissions.includes("contracts.edit_workflow");
