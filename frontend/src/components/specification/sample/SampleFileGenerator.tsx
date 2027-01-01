import React from "react";
import { Download, Eye, Sparkles } from "lucide-react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import type { Contract } from "@/types/contract";

import { AIProviderSelect } from "./AIProviderSelect";
import { FILE_EXTENSIONS } from "./fileTypes";
import { SampleOptions } from "./SampleOptions";
import { SamplePreview } from "./SamplePreview";
import { selectSampleSelector } from "./selectors";
import { generateContractSample } from "./thunks";

interface SampleFileGeneratorProps {
  contract: Contract;
  recordId: string | null;
}

export const SampleFileGenerator = (props: SampleFileGeneratorProps) => {
  const { contract, recordId } = props;
  const dispatch = useAppDispatch();
  const { generating } = useAppSelector(selectSampleSelector);
  const extension = FILE_EXTENSIONS[contract.format];

  const generate = (download: boolean) => {
    dispatch(
      generateContractSample({
        contractId: contract.id,
        recordId,
        encoding: contract.encoding,
        isBinary: contract.format === "excel",
        download,
      }),
    );
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 text-foreground shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-violet-600" />
            <h2 className="text-base font-bold text-foreground">
              Instant Sample File Generator
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Generates a .{extension} file from the rules of version{" "}
            {contract.version}.
          </p>
        </div>

        <SampleOptions />
      </div>

      <AIProviderSelect contractId={contract.id} />

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          disabled={generating}
          onClick={() => generate(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-body hover:bg-subtle disabled:opacity-40"
        >
          <Eye className="h-3.5 w-3.5" />
          Preview
        </button>
        <button
          type="button"
          disabled={generating}
          onClick={() => generate(true)}
          className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-500 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Download .{extension}
        </button>
      </div>

      <SamplePreview />
    </div>
  );
};
