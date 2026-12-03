import React, { useEffect, useState } from "react";
import { KeyRound, Palette, Users } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import { updateTenantSettings } from "../store/auth/ducks";
import {
  selectActiveTenant,
  selectCanManageTenantSettings,
  selectAuthError,
  selectSettingsAreSaving,
  selectSupportsSsoAndBranding,
  selectSupportsTeams,
  selectWorkspaceMembers,
  selectWorkspaceTeams,
} from "../store/auth/selectors";
import type { AuthPolicy } from "../types/accounts";

type BrandingFields = {
  logo_initials: string;
  primary_color: string;
  custom_domain: string;
  portal_footer: string;
};

const getBrandingFields = (
  branding: Record<string, string> | null,
): BrandingFields => ({
  logo_initials: branding?.logo_initials ?? "",
  primary_color: branding?.primary_color ?? "#4f46e5",
  custom_domain: branding?.custom_domain ?? "",
  portal_footer: branding?.portal_footer ?? "",
});

export const WorkspaceSettingsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const tenant = useAppSelector(selectActiveTenant);
  const canManageTenantSettings = useAppSelector(
    selectCanManageTenantSettings,
  );
  const teams = useAppSelector(selectWorkspaceTeams);
  const members = useAppSelector(selectWorkspaceMembers);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const supportsSsoAndBranding = useAppSelector(selectSupportsSsoAndBranding);
  const authPolicyOptions = tenant?.auth_policy_options ?? [];
  const isSaving = useAppSelector(selectSettingsAreSaving);
  const error = useAppSelector(selectAuthError);

  const [name, setName] = useState(tenant?.name ?? "");
  const [authPolicy, setAuthPolicy] = useState<AuthPolicy>(
    tenant?.auth_policy ?? "standard",
  );
  const [branding, setBranding] = useState<BrandingFields>(
    getBrandingFields(tenant?.branding ?? null),
  );
  const [allowedDomains, setAllowedDomains] = useState(
    tenant?.allowed_email_domains.join(", ") ?? "",
  );

  useEffect(() => {
    setName(tenant?.name ?? "");
    setAuthPolicy(tenant?.auth_policy ?? "standard");
    setBranding(getBrandingFields(tenant?.branding ?? null));
    setAllowedDomains(tenant?.allowed_email_domains.join(", ") ?? "");
  }, [
    tenant?.id,
    tenant?.name,
    tenant?.auth_policy,
    tenant?.branding,
    tenant?.allowed_email_domains,
  ]);

  if (!tenant) return null;

  const isAdmin = canManageTenantSettings;
  const selectedAuthPolicy = authPolicyOptions.find(
    (option) => option.value === authPolicy,
  );

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const domains = allowedDomains
      .split(",")
      .map((domain) => domain.trim())
      .filter(Boolean);
    await dispatch(
      updateTenantSettings({
        name,
        ...(supportsSsoAndBranding
          ? {
              auth_policy: authPolicy,
              allowed_email_domains: domains,
              branding: {
                ...tenant.branding,
                ...branding,
              },
            }
          : {}),
      }),
    );
  };

  const updateBranding = (patch: Partial<BrandingFields>) =>
    setBranding((current) => ({ ...current, ...patch }));

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Enterprise Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure partner portal branding, authentication, and workspace access.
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

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Custom Branding &amp; Partner Portal
                </h2>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {supportsSsoAndBranding ? "Enterprise" : "Workspace profile"}
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Workspace / Organization Name
                  </span>
                  <input
                    type="text"
                    disabled={!isAdmin || isSaving}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-slate-700">
                    Logo Monogram
                  </span>
                  <input
                    type="text"
                    maxLength={3}
                    disabled={!isAdmin || isSaving || !supportsSsoAndBranding}
                    value={branding.logo_initials}
                    onChange={(event) =>
                      updateBranding({
                        logo_initials: event.target.value.toUpperCase(),
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-center font-mono text-xs font-bold uppercase focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                  />
                </label>
              </div>

              {supportsSsoAndBranding && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Primary Brand Accent Color
                    </span>
                    <span className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5">
                      <input
                        type="color"
                        aria-label="Primary brand accent color"
                        disabled={!isAdmin || isSaving}
                        value={branding.primary_color}
                        onChange={(event) =>
                          updateBranding({ primary_color: event.target.value })
                        }
                        className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
                      />
                      <span className="font-mono text-xs text-slate-600">
                        {branding.primary_color}
                      </span>
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Custom Partner Portal Domain
                    </span>
                    <input
                      type="text"
                      disabled={!isAdmin || isSaving}
                      value={branding.custom_domain}
                      onChange={(event) =>
                        updateBranding({ custom_domain: event.target.value })
                      }
                      placeholder="partners.example.com"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-700">
                      Partner Portal Footer Notice
                    </span>
                    <input
                      type="text"
                      disabled={!isAdmin || isSaving}
                      value={branding.portal_footer}
                      onChange={(event) =>
                        updateBranding({ portal_footer: event.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                    />
                  </label>
                </>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Enterprise SSO &amp; Authentication
                </h2>
              </div>
              <span
                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
              >
                {selectedAuthPolicy?.label ?? authPolicy}
              </span>
            </div>

            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Authentication Policy
                </span>
                <select
                  disabled={
                    !isAdmin || isSaving || !supportsSsoAndBranding
                  }
                  value={authPolicy}
                  onChange={(event) =>
                    setAuthPolicy(event.target.value as AuthPolicy)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                >
                  {authPolicyOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Allowed Email Domains
                </span>
                <input
                  type="text"
                  disabled={!isAdmin || isSaving || !supportsSsoAndBranding}
                  value={allowedDomains}
                  onChange={(event) => setAllowedDomains(event.target.value)}
                  placeholder="example.com, partner.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                />
                <span className="mt-1 block text-[11px] text-slate-400">
                  Separate domains with commas.
                </span>
              </label>

              {!supportsSsoAndBranding && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                  SSO and custom branding are available on Enterprise workspaces.
                </p>
              )}
            </div>
          </section>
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

      <div
        className={`grid grid-cols-1 gap-6 ${
          supportsTeams ? "lg:grid-cols-2" : ""
        }`}
      >
        {supportsTeams && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
              <Users className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Teams ({teams.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 px-5">
              {teams.length ? (
                teams.map((team) => (
                  <div
                    key={team.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-800">
                        {team.name}
                      </div>
                      {team.description && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {team.description}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-400">
                      {team.slug}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-sm text-slate-500">No teams found.</p>
              )}
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
            <Users className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Workspace Members ({members.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 px-5">
            {members.length ? (
              members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="truncate text-slate-800">
                    {member.user?.email ?? member.id}
                  </span>
                  <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs capitalize text-slate-600">
                    {member.role}
                  </span>
                </div>
              ))
            ) : (
              <p className="py-4 text-sm text-slate-500">No members found.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
