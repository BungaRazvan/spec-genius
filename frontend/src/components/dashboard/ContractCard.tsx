import React from "react";
import { useNavigate } from "react-router-dom";
import { Copy, ExternalLink, Trash2 } from "lucide-react";

import type { ContractListItem } from "@/types/contract";

import { StatusPill } from "./StatusPill";

interface ContractCardProps {
  contract: ContractListItem;
  canCreate: boolean;
  canDelete: boolean;
  deletingId: string | null;
  onCopy: () => void;
  onDelete: () => void;
}

export const ContractCard = (props: ContractCardProps) => {
  const { contract, canCreate, canDelete, deletingId, onCopy, onDelete } =
    props;
  const navigate = useNavigate();

  return (
    <article
      onClick={() => navigate(`/contracts/${contract.id}`)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate(`/contracts/${contract.id}`);
        }
      }}
      role="link"
      tabIndex={0}
      className="group flex cursor-pointer flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow-md"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <span className="truncate rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                {contract.party_name || "No party"}
              </span>
            </div>
            <h2 className="truncate text-base font-semibold text-slate-900 group-hover:text-indigo-700">
              {contract.title}
            </h2>
          </div>
          <StatusPill contract={contract} />
        </div>
        <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">
          {contract.party_name || "No client or partner assigned"}
          {" · "}
          <span className="capitalize">{contract.domain}</span>
          {" · "}
          <span className="capitalize">{contract.direction}</span>
        </p>
      </div>

      <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="min-w-0 flex-1">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Expected file naming pattern
            </div>
            <div className="mt-1 truncate font-mono text-[10px] text-slate-700">
              {contract.filename_pattern || "Not configured"}
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-400">
            <span className="capitalize">{contract.domain}</span>
            {" · "}
            <span className="capitalize">{contract.direction}</span>
            {" · "}
            {contract.record_count ?? 0} records
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/contracts/${contract.id}`);
            }}
            className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open
          </button>
          {canCreate && (
            <button
              type="button"
              title="Copy as a separate draft; this does not create version history"
              onClick={(event) => {
                event.stopPropagation();
                onCopy();
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              title="Archive contract"
              disabled={deletingId !== null}
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deletingId === contract.id ? "Archiving..." : "Delete"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
