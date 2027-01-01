import React from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import type { Branding } from "@/types/review";

// The workspace's mark above a client's page, and the theme switch.
export const PortalBrand = ({
  branding,
  workspace,
}: {
  branding?: Branding | null;
  workspace?: string;
}) => (
  <div className="flex items-center justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2">
      {branding?.logo_initials && (
        <>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-brand-foreground">
            {branding.logo_initials}
          </span>
          <span className="truncate text-sm font-semibold">{workspace}</span>
        </>
      )}
    </div>
    <ThemeToggle className="text-muted-foreground hover:bg-muted" />
  </div>
);

export const PortalFooter = ({ branding }: { branding?: Branding | null }) =>
  branding?.portal_footer ? (
    <footer className="border-t border-border pt-3 text-center text-xs text-muted-foreground">
      {branding.portal_footer}
    </footer>
  ) : null;
