import React from "react";

import type { ContractListItem } from "@/types/contract";

export const StatusPill = ({ contract }: { contract: ContractListItem }) => (
  <span
    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
      contract.status === "active"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : contract.status === "deprecated"
          ? "border-slate-200 bg-slate-100 text-slate-600"
          : "border-amber-200 bg-amber-50 text-amber-800"
    }`}
  >
    {contract.status === "active"
      ? "Published"
      : contract.status === "deprecated"
        ? "Deprecated"
        : "Draft"}{" "}
    · v{contract.version}
  </span>
);
