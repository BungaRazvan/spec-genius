export type BrandingFields = {
  logo_initials: string;
  primary_color: string;
  custom_domain: string;
  portal_footer: string;
};

export const getBrandingFields = (
  branding: Record<string, string> | null,
): BrandingFields => ({
  logo_initials: branding?.logo_initials ?? "",
  primary_color: branding?.primary_color ?? "#4f46e5",
  custom_domain: branding?.custom_domain ?? "",
  portal_footer: branding?.portal_footer ?? "",
});
