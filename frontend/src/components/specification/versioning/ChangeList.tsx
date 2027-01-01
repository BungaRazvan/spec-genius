import React from "react";

import type { ContractDiffChange, ContractDiffResponse } from "../types";
import { ContractDiff } from "./ContractDiff";

interface ChangeListProps {
  diffData: ContractDiffResponse;
  visibleChanges: ContractDiffChange[];
}

export const ChangeList = ({ diffData, visibleChanges }: ChangeListProps) => (
  <>
    {visibleChanges.length === 0 ? (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
        {diffData.base
          ? "No differences found for this selection."
          : "No earlier version to compare against yet."}
      </div>
    ) : (
      <div className="space-y-3">
        {visibleChanges.map((change, index) => (
          <ContractDiff
            key={`${change.scope}-${change.field_name ?? index}`}
            change={change}
          />
        ))}
      </div>
    )}

    {visibleChanges.length < diffData.changes.length && (
      <div className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
        {`Showing ${visibleChanges.length} of ${diffData.changes.length} changes. Adjust the filter to see more.`}
      </div>
    )}
  </>
);
