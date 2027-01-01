import React, { useEffect, useState } from "react";
import { Bot } from "lucide-react";

import { apiFetch } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import { selectActiveTenant } from "@/store/auth/selectors";

import { AiProviderRow, ProviderSettings } from "./AiProviderRow";

const URL = "/api/accounts/tenant/ai-providers/";

export const AiProvidersSection = () => {
  const tenantId = useAppSelector(selectActiveTenant)?.id;
  const [providers, setProviders] = useState<ProviderSettings[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setProviders([]);
    setError("");

    apiFetch<ProviderSettings[]>(URL)
      .then((data) => current && setProviders(data ?? []))
      .catch((reason: Error) => current && setError(reason.message));

    return () => {
      current = false;
    };
  }, [tenantId]);

  const replace = (next: ProviderSettings) =>
    setProviders((all) =>
      all.map((item) => (item.kind === next.kind ? next : item)),
    );

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-brand-700" />
          <h2 className="text-sm font-bold text-foreground">AI Providers</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Used to generate realistic sample data with your own account. Keys are
          stored encrypted and are never shown again.
        </p>
      </div>

      {error && (
        <p role="alert" className="px-5 py-3 text-xs text-red-700">
          {error}
        </p>
      )}

      <div className="divide-y divide-line-faint">
        {providers.map((provider) => (
          <AiProviderRow
            key={`${tenantId}-${provider.kind}`}
            url={`${URL}${provider.kind}/`}
            provider={provider}
            onChange={replace}
          />
        ))}
      </div>
    </section>
  );
};
