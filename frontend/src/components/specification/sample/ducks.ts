import { createSlice, PayloadAction } from "@reduxjs/toolkit";

import { setActiveTenantSlug } from "@/store/auth/ducks";

import type { SampleFormat, SampleState } from "./types";
import { generateContractSample } from "./thunks";

const initialState: SampleState = {
  format: "csv",
  rowCount: 10,
  includeInvalidRow: true,
  seed: "42",
  locale: "en_GB",
  previewText: null,
  lastFilename: null,
  generating: false,
  error: null,
};

const sampleSlice = createSlice({
  name: "contractsSample",
  initialState,
  reducers: {
    setSampleFormat(state, action: PayloadAction<SampleFormat>) {
      state.format = action.payload;
      state.previewText = null;
      state.error = null;
    },
    setSampleRowCount(state, action: PayloadAction<number>) {
      state.rowCount = Math.min(1000, Math.max(1, action.payload));
    },
    setSampleIncludeInvalidRow(state, action: PayloadAction<boolean>) {
      state.includeInvalidRow = action.payload;
    },
    setSampleSeed(state, action: PayloadAction<string>) {
      state.seed = action.payload;
    },
    setSampleLocale(state, action: PayloadAction<string>) {
      state.locale = action.payload;
    },
    clearSamplePreview(state) {
      state.previewText = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(setActiveTenantSlug, () => initialState)
      .addCase(generateContractSample.pending, (state) => {
        state.generating = true;
        state.error = null;
      })
      .addCase(generateContractSample.fulfilled, (state, action) => {
        state.generating = false;
        state.lastFilename = action.payload.filename;
        state.previewText = action.payload.previewText;
      })
      .addCase(generateContractSample.rejected, (state, action) => {
        state.generating = false;
        state.error = action.payload ?? "Failed to generate sample file";
      });
  },
});

export const {
  setSampleFormat,
  setSampleRowCount,
  setSampleIncludeInvalidRow,
  setSampleSeed,
  setSampleLocale,
  clearSamplePreview,
} = sampleSlice.actions;

export default sampleSlice.reducer;
