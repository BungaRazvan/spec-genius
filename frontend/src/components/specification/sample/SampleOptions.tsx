import React from "react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import { setSampleIncludeInvalidRow, setSampleRowCount } from "./ducks";
import { selectSampleSelector } from "./selectors";

export const SampleOptions = () => {
  const dispatch = useAppDispatch();
  const { rowCount, includeInvalidRow, generating } =
    useAppSelector(selectSampleSelector);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
        <span className="text-slate-500">Rows:</span>
        <select
          value={rowCount}
          disabled={generating}
          onChange={(e) => dispatch(setSampleRowCount(Number(e.target.value)))}
          className="bg-transparent font-semibold text-slate-900 focus:outline-none"
        >
          {[5, 10, 25, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs font-medium text-amber-900">
        <input
          type="checkbox"
          checked={includeInvalidRow}
          disabled={generating}
          onChange={(e) =>
            dispatch(setSampleIncludeInvalidRow(e.target.checked))
          }
          className="h-3.5 w-3.5 rounded border-amber-300 text-indigo-600 focus:ring-0"
        />
        <span>Inject negative test row</span>
      </label>
    </div>
  );
};
