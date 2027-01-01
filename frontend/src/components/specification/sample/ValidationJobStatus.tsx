import React from "react";

import { useAppDispatch } from "@/lib/hooks";

import { cancelJob, isActiveJob } from "./jobThunks";
import type { SampleState } from "./types";
import { ValidationFindings } from "./ValidationFindings";

export const ValidationJobStatus = ({
  job,
}: {
  job: NonNullable<SampleState["job"]>;
}) => {
  const dispatch = useAppDispatch();

  if (job.report) {
    return <ValidationFindings report={job.report} />;
  }

  return (
    <div
      role="status"
      className="mt-3.5 flex items-center justify-between gap-3 rounded-lg border border-border bg-subtle p-3 text-xs"
    >
      <div>
        <p className="break-all font-bold text-foreground">{job.filename}</p>
        <p className="mt-1 text-soft">
          {job.status === "queued" && "Waiting to be tested..."}
          {job.status === "running" &&
            `Testing... ${job.rows_checked.toLocaleString()} rows checked`}
          {job.status === "cancelled" && "Test cancelled."}
          {job.status === "failed" && job.error}
        </p>
      </div>
      {isActiveJob(job) && (
        <button
          type="button"
          onClick={() =>
            dispatch(cancelJob({ contractId: job.contractId, jobId: job.id }))
          }
          className="rounded-lg border border-border bg-card px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
        >
          Cancel
        </button>
      )}
    </div>
  );
};
