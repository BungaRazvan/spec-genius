import { createAsyncThunk } from "@reduxjs/toolkit";

import { apiFetch } from "@/lib/api";

import type { ValidationJob } from "./types";

// A finished test stays on screen after a reload for this long.
const RESUME_WITHIN_MS = 24 * 60 * 60 * 1000;

type JobResponse = { job: ValidationJob | null };

const jobsUrl = (contractId: string) =>
  `/api/contracts/${contractId}/validation-jobs/`;

export const isActiveJob = (job: ValidationJob) =>
  job.status === "queued" || job.status === "running";

export const loadLatestJob = createAsyncThunk(
  "contracts/sample/latestJob",
  async ({ contractId }: { contractId: string }) => {
    const response = await apiFetch<JobResponse>(jobsUrl(contractId));
    const job = response?.job;

    if (!job) return null;

    const age = Date.now() - new Date(job.created_at).getTime();

    return isActiveJob(job) || age < RESUME_WITHIN_MS ? job : null;
  },
);

export const refreshJob = createAsyncThunk(
  "contracts/sample/refreshJob",
  async ({ contractId, jobId }: { contractId: string; jobId: string }) => {
    const response = await apiFetch<JobResponse>(
      `${jobsUrl(contractId)}${jobId}/`,
    );

    return response?.job ?? null;
  },
);

export const cancelJob = createAsyncThunk(
  "contracts/sample/cancelJob",
  async ({ contractId, jobId }: { contractId: string; jobId: string }) => {
    const response = await apiFetch<JobResponse>(
      `${jobsUrl(contractId)}${jobId}/cancel/`,
      { method: "POST" },
    );

    return response?.job ?? null;
  },
);
