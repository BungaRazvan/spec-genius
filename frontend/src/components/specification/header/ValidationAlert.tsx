import React from "react";

import type { ContractProblems } from "@/store/contracts/selectors";

export const ValidationAlert = ({
  problems,
}: {
  problems: ContractProblems;
}) => {
  if (!problems.version && !problems.sheetName && !problems.formatConfig) {
    return null;
  }

  return (
    <p role="alert" className="mt-1 text-[11px] font-medium text-red-700">
      {problems.version && "A version label is required. "}
      {problems.sheetName &&
        "Every Excel sheet must have a name before saving."}
      {problems.formatConfig &&
        "Check the format-specific settings before saving."}
    </p>
  );
};
