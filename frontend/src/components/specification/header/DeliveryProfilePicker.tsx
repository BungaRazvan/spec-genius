import React from "react";

import { useFeatureDocument } from "@/components/specification/useFeatureDocument";
import { useAppSelector } from "@/lib/hooks";
import type { Contract } from "@/types/contract";
import type { DeliveryProfileDocument } from "@/types/features";

const CONTROL_CLASS =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 disabled:bg-slate-50";

/** Takes a copy of one of the partner's delivery methods onto the contract. */
export const DeliveryProfilePicker: React.FC<{
  contract: Contract;
  canEdit: boolean;
}> = ({ contract, canEdit }) => {
  const isDirty = useAppSelector((state) => state.contracts.dirty);
  const { data, error, save } = useFeatureDocument<DeliveryProfileDocument>(
    contract.id,
    contract.revision,
    "delivery-profile",
  );
  const chosen = data?.profile ?? {};
  const listed = data?.options.some((item) => item.id === chosen.profile_id);
  const address = [
    chosen.url,
    chosen.host && `${chosen.host}${chosen.port ? `:${chosen.port}` : ""}`,
    chosen.bucket,
    chosen.path,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-1">
      <label className="block space-y-1">
        <span className="block text-xs font-semibold text-slate-700">
          Partner delivery method
        </span>
        <select
          aria-label="Partner delivery method"
          disabled={!canEdit || isDirty || !data || !contract.party}
          value={chosen.profile_id ?? ""}
          onChange={(event) =>
            void save({
              method: "PUT",
              body: { profile_id: event.target.value || null },
              basedOn: (document) => document.profile,
            })
          }
          className={CONTROL_CLASS}
        >
          <option value="">None chosen</option>
          {chosen.profile_id && !listed && (
            <option value={chosen.profile_id}>{chosen.profile_name}</option>
          )}
          {data?.options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {address && (
        <p className="break-all font-mono text-[11px] text-slate-600">
          {address}
        </p>
      )}
      {!contract.party && (
        <p className="text-[11px] text-slate-500">
          Choose a partner to use their delivery methods.
        </p>
      )}
      {contract.party && data && !data.options.length && (
        <p className="text-[11px] text-slate-500">
          This partner has none yet. Add them on the Clients &amp; Partners page.
        </p>
      )}
      {isDirty && (
        <p className="text-[11px] text-slate-500">
          Save your changes before choosing.
        </p>
      )}
      {chosen.profile_id &&
        (chosen.party_id !== contract.party ||
          chosen.method !== contract.delivery_method) && (
          <p className="text-[11px] text-amber-700">
            This no longer matches the contract's partner or delivery method.
          </p>
        )}
      {error && (
        <p role="alert" className="text-[11px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};
