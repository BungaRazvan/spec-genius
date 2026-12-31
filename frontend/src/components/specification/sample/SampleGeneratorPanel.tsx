import React from "react";

import { FileValidator } from "./FileValidator";
import { SampleFileGenerator } from "./SampleFileGenerator";
import type { SampleFormat } from "./types";

interface TestSampleGeneratorTabProps {
  contractId: string;
  clientCode?: string;
  versionLabel?: string;
  filenamePattern?: string;
  enabledFormats?: SampleFormat[];
}

const TestSampleGeneratorTab = (props: TestSampleGeneratorTabProps) => {
  const {
    contractId,
    clientCode = "CLIENT",
    versionLabel = "v1.0",
    filenamePattern = `${clientCode.toUpperCase()}_CLAIMS_{YYYYMMDD}_{SEQ}.{ext}`,
    enabledFormats = ["csv", "xlsx", "json"],
  } = props;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <SampleFileGenerator
        contractId={contractId}
        clientCode={clientCode}
        versionLabel={versionLabel}
        enabledFormats={enabledFormats}
      />
      <FileValidator
        clientCode={clientCode}
        versionLabel={versionLabel}
        filenamePattern={filenamePattern}
      />
    </div>
  );
};

export default TestSampleGeneratorTab;
