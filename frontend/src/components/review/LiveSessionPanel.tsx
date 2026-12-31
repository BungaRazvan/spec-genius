import React, { useCallback, useEffect, useState } from "react";

import { DiffValues } from "@/components/specification/versioning/DiffValues";
import { apiFetchRequired } from "@/lib/api";
import { extractError } from "@/lib/utils";
import type { LiveSession } from "@/types/review";

const BUTTON =
  "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const PRIMARY =
  "rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50";
const REFRESH_EVERY = 3000;

/** Starting and ending a client's live session, and what it changed. */
export const LiveSessionPanel = ({
  contractId,
  onChanged,
}: {
  contractId: string;
  onChanged: () => void;
}) => {
  const url = `/api/contracts/${contractId}/live-session/`;
  const [session, setSession] = useState<LiveSession | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = session?.active ?? false;

  const load = useCallback(
    () => apiFetchRequired<LiveSession>(url).then(setSession),
    [url],
  );

  useEffect(() => {
    load().catch((err) => setError(extractError(err)));
  }, [load]);

  useEffect(() => {
    if (!active) return undefined;

    const timer = setInterval(() => load().catch(() => {}), REFRESH_EVERY);
    return () => clearInterval(timer);
  }, [active, load]);

  const run = async (
    path: string,
    method: "POST" | "DELETE",
    body?: unknown,
  ) => {
    setBusy(true);
    setError("");

    try {
      setSession(await apiFetchRequired<LiveSession>(path, { method, body }));
      onChanged();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Live session{active ? " running" : ""}
          </h2>
          <p className="mt-1 max-w-xl text-xs text-slate-600">
            {active
              ? "The client can join and edit this draft with you. Stay on this contract: the session ends a minute after your team leaves."
              : "Let the client edit this draft together with you. Their changes apply straight away; you can undo any of them here."}
          </p>
        </div>
        <button
          type="button"
          disabled={busy || !session}
          className={active ? BUTTON : PRIMARY}
          onClick={() => run(url, active ? "DELETE" : "POST")}
        >
          {active ? "End live session" : "Start live session"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}

      {session?.started_at && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <h3 className="text-xs font-bold text-slate-900">
            {active ? "Changes this session" : "Changes since the last session began"}
          </h3>
          {!session.changes.length && (
            <p className="text-xs text-slate-500">Nothing has changed.</p>
          )}
          {session.changes.map((change) => (
            <article
              key={change.key}
              className="rounded-lg border border-slate-200 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-slate-900">
                  {change.record_name ? `${change.record_name}: ` : ""}
                  {change.summary}
                  <span
                    className={`ml-2 text-[11px] font-normal ${
                      change.from_client ? "text-amber-700" : "text-slate-500"
                    }`}
                  >
                    {change.author ?? "Unknown"}
                    {change.from_client ? " (client)" : ""}
                  </span>
                </p>
                {change.can_revert && (
                  <button
                    type="button"
                    disabled={busy}
                    className={BUTTON}
                    onClick={() =>
                      run(`${url}revert/`, "POST", { key: change.key })
                    }
                  >
                    Undo
                  </button>
                )}
              </div>
              <DiffValues change={{ ...change, category: "field" }} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
