import React from "react";

import type { ValidationFinding, ValidationReport } from "./types";

const LEVEL_CLASS = {
  error: "text-rose-700",
  warn: "text-amber-700",
  pass: "text-emerald-700",
};

const location = ({ sheet, row }: ValidationFinding) =>
  [sheet, row && `Row ${row}`].filter(Boolean).join(", ");

export const ValidationFindings = ({
  report,
}: {
  report: ValidationReport;
}) => {
  const errors = report.findings.filter((item) => item.level === "error");
  const hidden = report.error_count - errors.length;

  return (
    <div className="mt-3.5 max-h-72 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-subtle p-3">
      <p className="break-all text-xs font-bold text-foreground">
        {report.filename}:{" "}
        {report.valid ? "passed" : `${report.error_count} error(s)`}
      </p>
      {report.findings.map((item, index) => (
        <div
          key={index}
          className={`text-xs font-medium ${LEVEL_CLASS[item.level]}`}
        >
          {location(item) && <strong>{location(item)}: </strong>}
          {item.message}
        </div>
      ))}
      {hidden > 0 && (
        <p className="text-xs text-muted-foreground">
          {hidden} more error(s) not shown.
        </p>
      )}
    </div>
  );
};
