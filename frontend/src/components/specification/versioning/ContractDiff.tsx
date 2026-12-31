import React from "react";

import type { ContractDiffChange } from "../types";
import { DiffValues } from "./DiffValues";
import { getDiffStyles } from "./diffStyles";

export const ContractDiff = ({ change }: { change: ContractDiffChange }) => {
  const { cardBorder, statusBadge, impactPill } = getDiffStyles(change);

  return (
    <article className={`rounded-xl border p-4 shadow-2xs ${cardBorder}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${statusBadge.cls}`}
          >
            {statusBadge.text}
          </span>
          <span className="font-mono text-xs text-slate-500">
            {change.record_name ? `${change.record_name} / ` : ""}
            <strong className="font-semibold text-slate-900">
              {change.field_name || change.scope}
            </strong>
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${impactPill.cls}`}
        >
          {impactPill.text}
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-700">{change.summary}</p>

      <DiffValues change={change} />

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {change.changed_by_name
            ? `Change Made by: ${change.changed_by_name}`
            : ""}
        </span>
        <span>
          {change.changed_at
            ? `Updated at: ${new Date(change.changed_at).toLocaleString()}`
            : ""}
        </span>
      </div>
    </article>
  );
};
