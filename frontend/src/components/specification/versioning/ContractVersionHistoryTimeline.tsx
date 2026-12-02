import React from "react";

import { GitBranch, Lock, User } from "lucide-react";
import {
  getContractStatusClass,
  getContractStatusLabel,
} from "../ContractStatusBadge";
import { ContractStatus } from "@/src/types/contract";

interface ContractVersionHistoryTimelineProps {
  contract: {
    id: string;
    version: string;
    status: string;
    description?: string;
    updated_at: string;
    updated_by_name?: string;
    created_by_name?: string;
  };
  orderedVersions: Array<{
    id: string;
    version: string;
    status: ContractStatus;
    description?: string;
    updated_at: string;
    updated_by_name?: string;
    created_by_name?: string;
  }>;
  handleOpenVersion: (versionId: string) => void;
}

export const ContractVersionHistoryTimeline = (
  props: ContractVersionHistoryTimelineProps,
) => {
  const { orderedVersions, contract, handleOpenVersion } = props;

  return (
    <aside className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">Version Timeline</h2>
      </div>

      <div className="space-y-2.5">
        {orderedVersions.map((item) => {
          const isCurrent = item.id === contract.id;
          const isPublished = item.status === "active";
          const author = item.updated_by_name || item.created_by_name;

          return (
            <div
              key={item.id}
              onClick={() => handleOpenVersion(item.id)}
              className={`cursor-pointer rounded-xl border p-3.5 transition ${
                isCurrent
                  ? "border-indigo-500 bg-white ring-1 ring-indigo-500/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {isPublished ? (
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  ) : (
                    <GitBranch className="h-3.5 w-3.5 text-indigo-500" />
                  )}
                  <span className="font-mono text-xs font-bold text-slate-900">
                    v{item.version}
                  </span>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getContractStatusClass(item.status)}`}
                >
                  {getContractStatusLabel(item.status)}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  {author && <User className="h-3 w-3 text-slate-400" />}
                  {author ? `${author} · ` : ""}
                  {new Date(item.updated_at).toLocaleDateString(
                    navigator.language,
                    {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    },
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

export default ContractVersionHistoryTimeline;
