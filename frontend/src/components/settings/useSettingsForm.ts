import React, { useEffect, useState } from "react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { updateTenantSettings } from "@/store/auth/ducks";
import {
  selectActiveTenant,
  selectSupportsSsoAndBranding,
} from "@/store/auth/selectors";
import type { AuthPolicy } from "@/types/accounts";

import { BrandingFields, getBrandingFields } from "./brandingFields";

// Draft values for the workspace settings form, reset when the tenant changes.
export const useSettingsForm = () => {
  const dispatch = useAppDispatch();
  const tenant = useAppSelector(selectActiveTenant);
  const supportsSsoAndBranding = useAppSelector(selectSupportsSsoAndBranding);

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

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!tenant) return;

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

  return {
    name,
    setName,
    authPolicy,
    setAuthPolicy,
    branding,
    updateBranding,
    allowedDomains,
    setAllowedDomains,
    save,
  };
};
