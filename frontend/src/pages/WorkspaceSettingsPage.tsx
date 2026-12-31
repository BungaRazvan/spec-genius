import React from "react";

import { AiProvidersSection } from "@/components/settings/AiProvidersSection";
import { AuthSection } from "@/components/settings/AuthSection";
import { BrandingSection } from "@/components/settings/BrandingSection";
import { MembersSection } from "@/components/settings/MembersSection";
import { TeamsSection } from "@/components/settings/TeamsSection";
import { useSettingsForm } from "@/components/settings/useSettingsForm";
import { useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectAuthError,
  selectCanManageAiProviders,
  selectCanManageTenantSettings,
  selectSettingsAreSaving,
  selectSupportsSsoAndBranding,
  selectSupportsTeams,
} from "@/store/auth/selectors";

export const WorkspaceSettingsPage: React.FC = () => {
  const tenant = useAppSelector(selectActiveTenant);
  const isAdmin = useAppSelector(selectCanManageTenantSettings);
  const canManageAi = useAppSelector(selectCanManageAiProviders);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const supportsSsoAndBranding = useAppSelector(selectSupportsSsoAndBranding);
  const isSaving = useAppSelector(selectSettingsAreSaving);
  const error = useAppSelector(selectAuthError);
  const form = useSettingsForm();

  if (!tenant) return null;

  const access = { isAdmin, isSaving, supportsSsoAndBranding };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Enterprise Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure partner portal branding, authentication, and workspace
          access.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!isAdmin && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          You have read-only access to these settings. Ask a workspace owner or
          admin to make changes.
        </p>
      )}

      <form onSubmit={form.save} className="space-y-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <BrandingSection
            {...access}
            name={form.name}
            onNameChange={form.setName}
            branding={form.branding}
            onBrandingChange={form.updateBranding}
          />
          <AuthSection
            {...access}
            authPolicy={form.authPolicy}
            onAuthPolicyChange={form.setAuthPolicy}
            authPolicyOptions={tenant.auth_policy_options ?? []}
            allowedDomains={form.allowedDomains}
            onAllowedDomainsChange={form.setAllowedDomains}
          />
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSaving ? "Saving Settings..." : "Save Workspace Settings"}
            </button>
          </div>
        )}
      </form>

      {canManageAi && <AiProvidersSection />}

      <div
        className={`grid grid-cols-1 gap-6 ${
          supportsTeams ? "lg:grid-cols-2" : ""
        }`}
      >
        {supportsTeams && <TeamsSection />}
        <MembersSection />
      </div>
    </div>
  );
};
