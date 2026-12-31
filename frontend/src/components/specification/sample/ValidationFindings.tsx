import React from "react";

import type { ValidationFinding } from "./filenameRules";

const LEVEL_CLASS = {
  error: "text-rose-700",
  warn: "text-amber-700",
  pass: "text-emerald-700",
};

export const ValidationFindings = ({
  findings,
}: {
  findings: ValidationFinding[];
}) => {
  if (findings.length === 0) {
    return null;
  }

  return (
    <div className="mt-3.5 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {findings.map((item, index) => (
        <div
          key={index}
          className={`text-xs font-medium ${LEVEL_CLASS[item.level]}`}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
};
