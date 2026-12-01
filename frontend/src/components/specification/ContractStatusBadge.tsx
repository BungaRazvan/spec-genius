import React from "react";
import type { ContractStatus } from "../../types/contract";

const statusClass: Record<ContractStatus, string> = {
  draft: "border-amber-200 bg-amber-50 text-amber-800",
  active: "border-emerald-200 bg-emerald-50 text-emerald-800",
  deprecated: "border-slate-200 bg-slate-100 text-slate-600",
};

const statusLabel: Record<ContractStatus, string> = {
  draft: "Draft",
  active: "Published",
  deprecated: "Deprecated",
};

export const ContractStatusBadge: React.FC<{ status: ContractStatus }> = ({
  status,
}) => (
  <span
    className={`rounded border px-2.5 py-1.5 font-mono text-[11px] font-semibold ${statusClass[status]}`}
  >
    {statusLabel[status]}
  </span>
);

export const getContractStatusLabel = (status: ContractStatus) =>
  statusLabel[status];
export const getContractStatusClass = (status: ContractStatus) =>
  statusClass[status];
