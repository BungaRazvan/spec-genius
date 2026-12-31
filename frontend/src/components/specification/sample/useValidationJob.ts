import { useEffect, useState } from "react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import { isActiveJob, loadLatestJob, refreshJob } from "./jobThunks";
import { selectSampleSelector } from "./selectors";

const POLL_MS = 2000;

/** The contract's background test, kept up to date while it runs. */
export const useValidationJob = (contractId: string) => {
  const dispatch = useAppDispatch();
  const stored = useAppSelector(selectSampleSelector).job;
  const job = stored?.contractId === contractId ? stored : null;
  const jobId = job && isActiveJob(job) ? job.id : null;
  // Changes after every poll, so that a failed one is retried.
  const [polls, setPolls] = useState(0);

  useEffect(() => {
    dispatch(loadLatestJob({ contractId }));
  }, [contractId, dispatch]);

  useEffect(() => {
    if (!jobId) return undefined;

    const timer = setTimeout(async () => {
      await dispatch(refreshJob({ contractId, jobId }));
      setPolls((count) => count + 1);
    }, POLL_MS);

    return () => clearTimeout(timer);
  }, [contractId, jobId, polls, dispatch]);

  return job;
};
