export interface SampleState {
  rowCount: number;
  includeInvalidRow: boolean;
  // Empty for no AI.
  aiProvider: string;
  recordId: string | null;
  previewText: string | null;
  lastFilename: string | null;
  warnings: string[];
  report: ValidationReport | null;
  // A large file being tested in the background.
  job: (ValidationJob & { contractId: string }) | null;
  generating: boolean;
  validating: boolean;
  error: string | null;
  validationError: string | null;
  // Only the latest request of each kind may write its result.
  sampleRequestId: string | null;
  validationRequestId: string | null;
}

export interface ValidationFinding {
  level: "error" | "warn" | "pass";
  message: string;
  sheet?: string;
  row?: number;
  column?: string;
}

export interface ValidationReport {
  filename: string;
  valid: boolean;
  error_count: number;
  rows_checked: number;
  findings: ValidationFinding[];
}

export interface ValidationJob {
  id: string;
  filename: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  rows_checked: number;
  report: ValidationReport | null;
  error: string;
  created_at: string;
}

/** Small files are answered at once; large ones become a job. */
export type ValidationResponse = ValidationReport | { job: ValidationJob };

export interface AIOption {
  kind: string;
  label: string;
  model: string;
}

export interface SampleTarget {
  contractId: string;
  recordId: string | null;
}

export interface GenerateSampleArgs extends SampleTarget {
  encoding: string;
  isBinary: boolean;
  download: boolean;
}

export interface GenerateSampleResult {
  filename: string;
  previewText: string;
  warnings: string[];
}

export interface ValidateFileArgs extends SampleTarget {
  file?: File;
  filename?: string;
}
