import React from "react";

import type { ContractDiffResponse, ImpactFilter } from "../types";

interface ImpactFilterBarProps {
  summary: ContractDiffResponse["summary"];
  impactFilter: ImpactFilter;
  setImpactFilter: (filter: ImpactFilter) => void;
}

export const ImpactFilterBar = (props: ImpactFilterBarProps) => {
  const { summary, impactFilter, setImpactFilter } = props;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
      {(
        [
          ["all", `All Changes (${summary.total})`],
          ["breaking", `Breaking (${summary.breaking})`],
          ["additive", `Additive (${summary.additive})`],
          ["note", `Notes (${summary.note})`],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => setImpactFilter(key)}
          className={`rounded-full px-3 py-1 font-semibold transition ${
            impactFilter === key
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};
