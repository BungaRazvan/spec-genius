import React from "react";

import type { ContractDiffChange } from "../types";
import { formatReadableValue, hasMeaningfulValue } from "../utils";

export const DiffValues = ({ change }: { change: ContractDiffChange }) => {
  const showOld = hasMeaningfulValue(change.old_value);
  const showNew = hasMeaningfulValue(change.new_value);

  if (!showOld && !showNew) {
    return null;
  }

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
      {showOld && (
        <div className="space-y-1">
          <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-rose-800">
            Before
          </span>
          <div className="rounded border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 font-mono text-[11px] text-rose-900 line-through whitespace-pre-wrap">
            {formatReadableValue(change.old_value, change.scope)}
          </div>
        </div>
      )}
      {showNew && (
        <div className="space-y-1">
          <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-emerald-800">
            After
          </span>
          <div className="rounded border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 font-mono text-[11px] text-emerald-950 whitespace-pre-wrap">
            {formatReadableValue(change.new_value, change.scope)}
          </div>
        </div>
      )}
    </div>
  );
};
