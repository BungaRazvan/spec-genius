import React from "react";
import { Check, Copy } from "lucide-react";

import { getContractStatusLabel } from "../ContractStatusBadge";
import type {
  ContractDiffResponse,
  ImpactFilter,
  OrderedVersions,
} from "../types";
import { ImpactFilterBar } from "./ImpactFilterBar";

interface CompareVersionsHeaderProps {
  baseId: string;
  targetId: string;
  orderedVersions: OrderedVersions;
  impactFilter: ImpactFilter;
  setBaseId: (id: string) => void;
  setTargetId: (id: string) => void;
  setImpactFilter: (filter: ImpactFilter) => void;
  handleCopyGuide: () => void;
  copiedGuide: boolean;
  diffData: ContractDiffResponse | null;
}

export const CompareVersionsHeader = (props: CompareVersionsHeaderProps) => {
  const {
    baseId,
    targetId,
    orderedVersions,
    impactFilter,
    setBaseId,
    setTargetId,
    setImpactFilter,
    handleCopyGuide,
    copiedGuide,
    diffData,
  } = props;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Compare:</span>
          <select
            aria-label="Baseline version"
            value={baseId}
            onChange={(e) => setBaseId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800"
          >
            <option value="">Previous version</option>
            {orderedVersions
              .filter((v) => v.id !== targetId)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version} ({getContractStatusLabel(v.status)})
                </option>
              ))}
          </select>
          <span className="text-slate-400">→</span>
          <select
            aria-label="Target version"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800"
          >
            {orderedVersions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.version} ({getContractStatusLabel(v.status)})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCopyGuide}
            disabled={!diffData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {copiedGuide ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                Copy Migration Guide
              </>
            )}
          </button>
        </div>
      </div>

      {diffData && (
        <ImpactFilterBar
          summary={diffData.summary}
          impactFilter={impactFilter}
          setImpactFilter={setImpactFilter}
        />
      )}
    </div>
  );
};
