import React from "react";
import { Palette } from "lucide-react";

import type { BrandingFields } from "./brandingFields";

interface BrandingSectionProps {
  name: string;
  onNameChange: (name: string) => void;
  branding: BrandingFields;
  onBrandingChange: (patch: Partial<BrandingFields>) => void;
  isAdmin: boolean;
  isSaving: boolean;
  supportsSsoAndBranding: boolean;
}

export const BrandingSection = (props: BrandingSectionProps) => {
  const {
    name,
    onNameChange,
    branding,
    onBrandingChange,
    isAdmin,
    isSaving,
    supportsSsoAndBranding,
  } = props;

  return (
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
              onChange={(event) => onNameChange(event.target.value)}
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
                onBrandingChange({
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
                    onBrandingChange({ primary_color: event.target.value })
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
                  onBrandingChange({ custom_domain: event.target.value })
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
                  onBrandingChange({ portal_footer: event.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
              />
            </label>
          </>
        )}
      </div>
    </section>
  );
};
