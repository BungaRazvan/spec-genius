import React, { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { selectHasFeature } from "@/store/auth/selectors";

import { setSampleAiProvider } from "./ducks";
import { selectSampleSelector } from "./selectors";
import type { AIOption } from "./types";

/** Lets the text fields be filled by one of the workspace's AI providers. */
export const AIProviderSelect = ({ contractId }: { contractId: string }) => {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(selectHasFeature("ai_providers"));
  const { aiProvider, generating } = useAppSelector(selectSampleSelector);
  const [options, setOptions] = useState<AIOption[]>([]);

  useEffect(() => {
    let current = true;
    setOptions([]);

    if (!enabled) {
      dispatch(setSampleAiProvider(""));
      return;
    }

    apiFetch<{ ai_providers: AIOption[] }>(
      `/api/contracts/${contractId}/sample-options/`,
    )
      .then((data) => {
        if (!current) return;
        const found = data?.ai_providers ?? [];
        setOptions(found);
        if (!found.some((option) => option.kind === aiProvider)) {
          dispatch(setSampleAiProvider(""));
        }
      })
      // Generation still works without AI.
      .catch(() => current && dispatch(setSampleAiProvider("")));

    return () => {
      current = false;
    };
    // Reloads for another contract, not when the choice changes.
  }, [contractId, enabled, dispatch]);

  if (options.length === 0) return null;

  const chosen = options.find((option) => option.kind === aiProvider);

  return (
    <div className="mt-3 space-y-1">
      <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-body">
        <span className="text-muted-foreground">Generate with:</span>
        <select
          value={aiProvider}
          disabled={generating}
          onChange={(e) => dispatch(setSampleAiProvider(e.target.value))}
          className="bg-transparent font-semibold text-foreground focus:outline-none"
        >
          <option value="">Faker (default)</option>
          {options.map((option) => (
            <option key={option.kind} value={option.kind}>
              {option.label} · {option.model}
            </option>
          ))}
        </select>
      </label>
      {chosen && (
        <p className="text-[11px] text-muted-foreground">
          Field names, rules, examples and notes are sent to {chosen.label}.
          Files over 50 rows repeat its values.
        </p>
      )}
    </div>
  );
};
