import React from "react";

import type {
  ContractDiffChange,
  ContractDiffResponse,
  ImpactFilter,
  OrderedVersions,
} from "../types";
import { ChangeList } from "./ChangeList";
import { CompareVersionsHeader } from "./CompareVersionsHeader";

interface ContractVersionHistoryChangesProps {
  baseId: string;
  targetId: string;
  orderedVersions: OrderedVersions;
  diffData: ContractDiffResponse | null;
  diffLoading: boolean;
  diffError: string | null;
  impactFilter: ImpactFilter;
  setBaseId: (id: string) => void;
  setTargetId: (id: string) => void;
  setImpactFilter: (filter: ImpactFilter) => void;
  handleCopyGuide: () => void;
  copiedGuide: boolean;
  visibleChanges: ContractDiffChange[];
}

const ContractVersionHistoryChanges = (
  props: ContractVersionHistoryChangesProps,
) => {
  const {
    baseId,
    targetId,
    orderedVersions,
    diffData,
    diffLoading,
    diffError,
    impactFilter,
    setBaseId,
    setTargetId,
    setImpactFilter,
    handleCopyGuide,
    copiedGuide,
    visibleChanges,
  } = props;

  return (
    <section className="space-y-4">
      <CompareVersionsHeader
        baseId={baseId}
        targetId={targetId}
        orderedVersions={orderedVersions}
        impactFilter={impactFilter}
        setBaseId={setBaseId}
        setTargetId={setTargetId}
        setImpactFilter={setImpactFilter}
        handleCopyGuide={handleCopyGuide}
        copiedGuide={copiedGuide}
        diffData={diffData}
      />

      {diffLoading && (
        <div className="rounded-xl border border-border bg-card p-6 text-xs text-muted-foreground">
          Comparing versions...
        </div>
      )}

      {diffError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800"
        >
          {diffError}
        </div>
      )}

      {!diffLoading && !diffError && diffData && (
        <ChangeList diffData={diffData} visibleChanges={visibleChanges} />
      )}
    </section>
  );
};

export default ContractVersionHistoryChanges;
