import React, { useEffect, useState } from "react";

import { errorText } from "@/components/specification/useFeatureDocument";
import { apiFetch } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import {
  selectCanEditDeliveryProfiles,
  selectWorkspaceOptions,
} from "@/store/auth/selectors";
import type { Party } from "@/types/contract";
import type { DeliveryProfile } from "@/types/features";

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-normal";

const EMPTY = {
  name: "",
  method: "sftp_pull",
  host: "",
  port: "",
  path: "",
  url: "",
  bucket: "",
  notes: "",
};
type Draft = typeof EMPTY;

// Which boxes make sense for each method.
const FIELDS: Record<string, (keyof Draft)[]> = {
  sftp_pull: ["host", "port", "path"],
  sftp_upload: ["host", "port", "path"],
  api: ["url"],
  object_storage: ["bucket", "path"],
  manual_upload: [],
};
const LABELS: Partial<Record<keyof Draft, string>> = {
  host: "Server",
  port: "Port",
  path: "Folder or prefix",
  url: "Address (URL)",
  bucket: "Bucket",
};

export const DeliveryProfilesDialog: React.FC<{
  party: Party;
  onClose: () => void;
}> = ({ party, onClose }) => {
  const canEdit = useAppSelector(selectCanEditDeliveryProfiles);
  const methods = useAppSelector(selectWorkspaceOptions)?.delivery_methods;
  const url = `/api/parties/${party.id}/delivery-profiles/`;
  const [profiles, setProfiles] = useState<DeliveryProfile[] | null>(null);
  // "" adds a new one.
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    apiFetch<DeliveryProfile[]>(url).then(
      (items) => setProfiles(items ?? []),
      (reason) => setError(errorText(reason)),
    );

  useEffect(() => {
    void load();
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    setEditing("");
    setDraft(EMPTY);
  };

  const run = async (request: () => Promise<unknown>) => {
    setBusy(true);
    setError("");

    try {
      await request();
      reset();
      await load();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const shown = FIELDS[draft.method] ?? [];
    // Boxes hidden by the method are cleared rather than kept out of sight.
    const keep = (key: keyof Draft) =>
      shown.includes(key) ? draft[key].trim() : "";

    void run(() =>
      apiFetch(editing ? `${url}${editing}/` : url, {
        method: editing ? "PATCH" : "POST",
        body: {
          name: draft.name.trim(),
          method: draft.method,
          notes: draft.notes,
          host: keep("host"),
          port: keep("port") ? Number(keep("port")) : null,
          path: keep("path"),
          url: keep("url"),
          bucket: keep("bucket"),
        },
      }),
    );
  };

  const set = (key: keyof Draft, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Delivery methods for ${party.name}`}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Delivery methods for {party.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            Close
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <ul className="mt-3 space-y-2 text-sm">
          {profiles?.length === 0 && (
            <li className="text-slate-500">None added yet.</li>
          )}
          {profiles?.map((profile) => (
            <li
              key={profile.id}
              className="flex items-start justify-between gap-2 rounded-md border border-slate-200 p-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-slate-800">{profile.name}</p>
                <p className="break-all text-xs text-slate-500">
                  {[
                    methods?.find((item) => item.value === profile.method)
                      ?.label ?? profile.method,
                    profile.host,
                    profile.url,
                    profile.bucket,
                    profile.path,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {canEdit && (
                <span className="flex shrink-0 gap-2 text-xs font-medium">
                  <button
                    type="button"
                    aria-label={`Edit ${profile.name}`}
                    onClick={() => {
                      setEditing(profile.id);
                      setDraft({
                        ...profile,
                        port: profile.port ? String(profile.port) : "",
                      });
                    }}
                    className="text-indigo-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${profile.name}`}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete "${profile.name}"? Contracts that already use it keep their copy.`,
                        )
                      ) {
                        void run(() =>
                          apiFetch(`${url}${profile.id}/`, {
                            method: "DELETE",
                          }),
                        );
                      }
                    }}
                    className="text-red-700"
                  >
                    Delete
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>

        {canEdit && (
          <form
            onSubmit={submit}
            className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-700"
          >
            <label>
              Name
              <input
                required
                maxLength={80}
                value={draft.name}
                onChange={(event) => set("name", event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label>
              Method
              <select
                value={draft.method}
                onChange={(event) => set("method", event.target.value)}
                className={INPUT_CLASS}
              >
                {methods?.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {(FIELDS[draft.method] ?? []).map((key) => (
              <label key={key}>
                {LABELS[key]}
                <input
                  type={key === "port" ? "number" : "text"}
                  value={draft[key]}
                  onChange={(event) => set(key, event.target.value)}
                  className={INPUT_CLASS}
                />
              </label>
            ))}
            <label className="col-span-2">
              Notes (your team only)
              <textarea
                rows={2}
                maxLength={2000}
                value={draft.notes}
                onChange={(event) => set("notes", event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <p className="col-span-2 font-normal text-slate-500">
              Do not enter passwords or keys here.
            </p>
            <div className="col-span-2 flex justify-end gap-2">
              {editing && (
                <button type="button" onClick={reset} className="px-3 py-1.5">
                  Cancel edit
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-white disabled:opacity-40"
              >
                {editing ? "Save changes" : "Add delivery method"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
