import { createSlice, isAnyOf, PayloadAction } from "@reduxjs/toolkit";

import { setActiveTenantSlug } from "@/store/auth/ducks";

import { cancelJob, loadLatestJob, refreshJob } from "./jobThunks";

import { generateContractSample, validateContractFile } from "./thunks";
import type { SampleState } from "./types";

const initialState: SampleState = {
  rowCount: 10,
  includeInvalidRow: false,
  aiProvider: "",
  recordId: null,
  previewText: null,
  lastFilename: null,
  warnings: [],
  report: null,
  job: null,
  generating: false,
  validating: false,
  error: null,
  validationError: null,
  sampleRequestId: null,
  validationRequestId: null,
};

const clearResults = (state: SampleState): SampleState => ({
  ...initialState,
  rowCount: state.rowCount,
  includeInvalidRow: state.includeInvalidRow,
  aiProvider: state.aiProvider,
  recordId: state.recordId,
  // Still running on the server; it is only shown for its own contract.
  job: state.job,
});

const sampleSlice = createSlice({
  name: "contractsSample",
  initialState,
  reducers: {
    setSampleRowCount(state, action: PayloadAction<number>) {
      state.rowCount = Math.min(1000, Math.max(1, action.payload));
    },
    setSampleIncludeInvalidRow(state, action: PayloadAction<boolean>) {
      state.includeInvalidRow = action.payload;
    },
    setSampleAiProvider(state, action: PayloadAction<string>) {
      state.aiProvider = action.payload;
    },
    setSampleRecordId(state, action: PayloadAction<string>) {
      return { ...clearResults(state), recordId: action.payload };
    },
    // Used when the contract on screen changes or is saved.
    clearSampleResults: (state) => clearResults(state),
  },
  extraReducers: (builder) => {
    builder
      .addCase(setActiveTenantSlug, () => initialState)
      .addCase(generateContractSample.pending, (state, action) => {
        state.sampleRequestId = action.meta.requestId;
        state.generating = true;
        state.error = null;
      })
      .addCase(generateContractSample.fulfilled, (state, action) => {
        if (state.sampleRequestId !== action.meta.requestId) return;
        state.generating = false;
        state.lastFilename = action.payload.filename;
        state.previewText = action.payload.previewText;
        state.warnings = action.payload.warnings;
      })
      .addCase(generateContractSample.rejected, (state, action) => {
        if (state.sampleRequestId !== action.meta.requestId) return;
        state.generating = false;
        state.previewText = null;
        state.warnings = [];
        state.error = action.payload ?? "Failed to generate sample file";
      })
      .addCase(validateContractFile.pending, (state, action) => {
        state.job = null;
        state.validationRequestId = action.meta.requestId;
        state.validating = true;
        state.report = null;
        state.validationError = null;
      })
      .addCase(validateContractFile.fulfilled, (state, action) => {
        if (state.validationRequestId !== action.meta.requestId) return;
        state.validating = false;
        if ("job" in action.payload) {
          const { contractId } = action.meta.arg;
          state.job = { ...action.payload.job, contractId };
        } else {
          state.report = action.payload;
        }
      })
      .addCase(validateContractFile.rejected, (state, action) => {
        if (state.validationRequestId !== action.meta.requestId) return;
        state.validating = false;
        state.validationError = action.payload ?? "Failed to test the file";
      })
      .addCase(loadLatestJob.fulfilled, (state, action) => {
        const { contractId } = action.meta.arg;

        // A newer upload wins over what was found on the server.
        if (action.payload && !state.validating && !state.report) {
          if (state.job?.contractId !== contractId) {
            state.job = { ...action.payload, contractId };
          }
        }
      })
      .addMatcher(
        isAnyOf(refreshJob.fulfilled, cancelJob.fulfilled),
        (state, action) => {
          if (action.payload && state.job?.id === action.payload.id) {
            state.job = { ...action.payload, contractId: state.job.contractId };
          }
        },
      );
  },
});

export const {
  setSampleRowCount,
  setSampleIncludeInvalidRow,
  setSampleAiProvider,
  setSampleRecordId,
  clearSampleResults,
} = sampleSlice.actions;

export default sampleSlice.reducer;
