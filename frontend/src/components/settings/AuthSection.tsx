import React from "react";
import { KeyRound } from "lucide-react";

import type { AuthPolicy, Tenant } from "@/types/accounts";

interface AuthSectionProps {
  authPolicy: AuthPolicy;
  onAuthPolicyChange: (policy: AuthPolicy) => void;
  authPolicyOptions: NonNullable<Tenant["auth_policy_options"]>;
  allowedDomains: string;
  onAllowedDomainsChange: (domains: string) => void;
  isAdmin: boolean;
  isSaving: boolean;
  supportsSsoAndBranding: boolean;
}

export const AuthSection = (props: AuthSectionProps) => {
  const {
    authPolicy,
    onAuthPolicyChange,
    authPolicyOptions,
    allowedDomains,
    onAllowedDomainsChange,
    isAdmin,
    isSaving,
    supportsSsoAndBranding,
  } = props;

  const selectedAuthPolicy = authPolicyOptions.find(
    (option) => option.value === authPolicy,
  );

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-foreground">
            Enterprise SSO &amp; Authentication
          </h2>
        </div>
        <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-semibold text-soft">
          {selectedAuthPolicy?.label ?? authPolicy}
        </span>
      </div>

      <div className="space-y-4 p-5">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-body">
            Authentication Policy
          </span>
          <select
            disabled={!isAdmin || isSaving || !supportsSsoAndBranding}
            value={authPolicy}
            onChange={(event) =>
              onAuthPolicyChange(event.target.value as AuthPolicy)
            }
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium focus:border-brand-500 focus:outline-none disabled:bg-subtle"
          >
            {authPolicyOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-body">
            Allowed Email Domains
          </span>
          <input
            type="text"
            disabled={!isAdmin || isSaving || !supportsSsoAndBranding}
            value={allowedDomains}
            onChange={(event) => onAllowedDomainsChange(event.target.value)}
            placeholder="example.com, partner.com"
            className="w-full rounded-lg border border-border px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none disabled:bg-subtle"
          />
          <span className="mt-1 block text-[11px] text-faint">
            Separate domains with commas.
          </span>
        </label>

        {!supportsSsoAndBranding && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
            SSO and custom branding are available on the Team plan.
          </p>
        )}
      </div>
    </section>
  );
};
