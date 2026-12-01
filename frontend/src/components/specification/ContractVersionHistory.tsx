import React from "react";
import { useNavigate } from "react-router-dom";
import type { ContractListItem } from "../../types/contract";
import {
  getContractStatusClass,
  getContractStatusLabel,
} from "./ContractStatusBadge";

interface ContractVersionHistoryProps {
  contract: ContractListItem;
  versions: ContractListItem[];
  isDirty: boolean;
}

export const ContractVersionHistory: React.FC<
  ContractVersionHistoryProps
> = ({ contract, versions, isDirty }) => {
  const navigate = useNavigate();

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-[1000px] space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Versions &amp; history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Each version is a separate specification. Drafting a new version
            does not replace the currently published one.
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {versions.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 last:border-b-0"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    v{item.version}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getContractStatusClass(item.status)}`}
                  >
                    {getContractStatusLabel(item.status)}
                  </span>
                  {item.id === contract.id && (
                    <span className="text-[11px] font-medium text-indigo-600">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Updated {new Date(item.updated_at).toLocaleString()}
                </p>
              </div>
              {item.id !== contract.id && (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      isDirty &&
                      !window.confirm(
                        "Discard your unsaved changes and open this version?",
                      )
                    ) {
                      return;
                    }
                    navigate(`/contracts/${item.id}`);
                  }}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  Open version
                </button>
              )}
            </div>
          ))}
        </div>
        {versions.length === 1 && (
          <p className="text-xs text-slate-500">
            No other versions yet. Use “New draft version” above to start one
            while keeping this version intact.
          </p>
        )}
      </div>
    </main>
  );
};
