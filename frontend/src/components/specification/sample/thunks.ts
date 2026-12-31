import { createAsyncThunk } from "@reduxjs/toolkit";

import { apiDownload, apiFetch } from "@/lib/api";
import type { RootState } from "@/store";

import { formatSize } from "./fileTypes";
import type {
  GenerateSampleArgs,
  GenerateSampleResult,
  SampleTarget,
  ValidateFileArgs,
  ValidationResponse,
} from "./types";

const PREVIEW_LIMIT = 20_000;
// Preview and download use the same seed, so they contain the same values.
const SEED = "42";

type ThunkConfig = { state: RootState; rejectValue: string };

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const requestSample = async (
  { contractId, recordId }: SampleTarget,
  rowCount: number,
  includeInvalidRow: boolean,
  aiProvider: string,
) => {
  const params = new URLSearchParams({
    rows: String(rowCount),
    include_invalid: String(includeInvalidRow),
    seed: SEED,
  });

  if (recordId) {
    params.set("record", recordId);
  }

  if (aiProvider) {
    params.set("ai", aiProvider);
  }

  // AI generation spends the workspace's credit, so the server wants a POST.
  const download = await apiDownload(
    `/api/contracts/${contractId}/sample/?${params}`,
    aiProvider ? "POST" : "GET",
  );

  return { ...download, filename: download.filename ?? "sample" };
};

const requestValidation = async ({
  contractId,
  recordId,
  file,
  filename,
}: ValidateFileArgs) => {
  const body = new FormData();

  if (file) body.append("file", file);
  if (filename) body.append("filename", filename);
  if (recordId) body.append("record", recordId);

  const report = await apiFetch<ValidationResponse>(
    `/api/contracts/${contractId}/validate-file/`,
    { method: "POST", body },
  );

  return report as ValidationResponse;
};

const saveFile = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

const readText = async (blob: Blob, encoding: string) => {
  const bytes = await blob.arrayBuffer();

  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
};

export const generateContractSample = createAsyncThunk<
  GenerateSampleResult,
  GenerateSampleArgs,
  ThunkConfig
>("contracts/sample/generate", async (args, { getState, rejectWithValue }) => {
  const { rowCount, includeInvalidRow, aiProvider } =
    getState().contracts.sample;

  try {
    const { blob, filename, headers } = await requestSample(
      args,
      rowCount,
      includeInvalidRow,
      aiProvider,
    );

    if (args.download) {
      saveFile(blob, filename);
    }

    const previewText = args.isBinary
      ? `Excel workbook (${blob.size.toLocaleString()} bytes). Download it to view.`
      : (await readText(blob, args.encoding)).slice(0, PREVIEW_LIMIT);

    return {
      filename,
      previewText,
      warnings: JSON.parse(headers.get("x-sample-warnings") ?? "[]"),
    };
  } catch (error) {
    return rejectWithValue(message(error, "Failed to generate sample file"));
  }
});

export const validateContractFile = createAsyncThunk<
  ValidationResponse,
  ValidateFileArgs,
  ThunkConfig
>("contracts/sample/validate", async (args, { getState, rejectWithValue }) => {
  const limit = getState().auth.activeTenant?.max_upload_bytes;

  // Saves uploading a file the server will refuse.
  if (args.file && limit && args.file.size > limit) {
    return rejectWithValue(
      `Your workspace can test files up to ${formatSize(limit)}.`,
    );
  }

  try {
    return await requestValidation(args);
  } catch (error) {
    return rejectWithValue(message(error, "Failed to test the file"));
  }
});
