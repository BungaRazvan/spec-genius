import React from "react";

import { useAppDispatch } from "@/lib/hooks";
import { patchActiveContractMeta } from "@/store/contracts/ducks";
import type { Contract } from "@/types/contract";

interface FilenamePatternPanelProps {
  contract: Contract;
  canEdit: boolean;
}

export const FilenamePatternPanel = ({
  contract,
  canEdit,
}: FilenamePatternPanelProps) => {
  const dispatch = useAppDispatch();

  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-amber-950">
          Filename pattern template
        </span>
        <input
          type="text"
          disabled={!canEdit}
          placeholder="{party_code}_{YYYYMMDD}.{ext}"
          data-collab="meta:filename_pattern"
          value={contract.filename_pattern}
          onChange={(event) =>
            dispatch(
              patchActiveContractMeta({
                filename_pattern: event.target.value,
              }),
            )
          }
          className="w-full rounded-md border border-amber-200 bg-card px-3 py-2 font-mono text-xs text-foreground focus:border-amber-500 focus:outline-none disabled:bg-subtle"
        />
      </label>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Define the expected filename for files delivered under this
        specification.
      </p>
    </div>
  );
};
