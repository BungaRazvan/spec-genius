export type SampleFormat = "csv" | "xlsx" | "json";

export interface SampleState {
  format: SampleFormat;
  rowCount: number;
  includeInvalidRow: boolean;
  seed: string;
  locale: string;
  previewText: string | null;
  lastFilename: string | null;
  generating: boolean;
  error: string | null;
}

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

export interface GenerateSampleArgs {
  contractId: string;
  format: SampleFormat;
  rowCount: number;
  includeInvalidRow: boolean;
  seed?: string;
  locale?: string;
  triggerDownload?: boolean;
}

export interface GenerateSampleResult {
  filename: string;
  previewText: string | null;
}
