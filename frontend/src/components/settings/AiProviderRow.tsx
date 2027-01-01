import React, { useState } from "react";

import { apiFetch } from "@/lib/api";

export interface ProviderSettings {
  kind: string;
  label: string;
  needs_key: boolean;
  configured: boolean;
  model: string;
  key_hint: string;
  default_model: string;
}

interface AiProviderRowProps {
  url: string;
  provider: ProviderSettings;
  onChange: (provider: ProviderSettings) => void;
}

const inputClass =
  "w-full rounded-lg border border-border px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none";

export const AiProviderRow = (props: AiProviderRowProps) => {
  const { url, provider, onChange } = props;
  const [model, setModel] = useState(provider.model || provider.default_model);
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed");
    } finally {
      setBusy(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => {
      const saved = await apiFetch<ProviderSettings>(url, {
        method: "PUT",
        body: { model: model.trim(), api_key: apiKey.trim() },
      });
      setApiKey("");
      if (saved) onChange(saved);
    });
  };

  const remove = () =>
    run(async () => {
      await apiFetch(url, { method: "DELETE" });
      setModel(provider.default_model);
      onChange({ ...provider, configured: false, model: "", key_hint: "" });
    });

  return (
    <form onSubmit={save} aria-label={provider.label} className="p-5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-bold text-foreground">{provider.label}</h3>
        <span
          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
            provider.configured
              ? "bg-emerald-50 text-emerald-700"
              : "bg-muted text-soft"
          }`}
        >
          {provider.configured ? "Connected" : "Not set up"}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[160px] flex-1">
          <span className="mb-1 block text-xs font-semibold text-body">
            Model
          </span>
          <input
            type="text"
            required
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Model name"
            className={inputClass}
          />
        </label>

        {provider.needs_key && (
          <label className="min-w-[200px] flex-1">
            <span className="mb-1 block text-xs font-semibold text-body">
              API key
            </span>
            <input
              type="password"
              autoComplete="off"
              required={!provider.configured}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                provider.configured
                  ? `Saved, ends in ${provider.key_hint}`
                  : "Paste your key"
              }
              className={inputClass}
            />
          </label>
        )}

        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50"
        >
          {busy ? "Checking..." : "Save"}
        </button>
        {provider.configured && (
          <button
            type="button"
            disabled={busy}
            onClick={remove}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-body hover:bg-subtle disabled:opacity-50"
          >
            Remove
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </form>
  );
};
