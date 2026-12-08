import { createAsyncThunk } from "@reduxjs/toolkit";
import { getStoredTenantSlug } from "@/lib/api";
import type { GenerateSampleArgs, GenerateSampleResult } from "./types";

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const generateContractSample = createAsyncThunk<
  GenerateSampleResult,
  GenerateSampleArgs,
  { rejectValue: string }
>("contracts/sample/generate", async (args, { rejectWithValue }) => {
  try {
    const params = new URLSearchParams({
      format: args.format,
      rows: String(args.rowCount),
      include_invalid: String(args.includeInvalidRow),
    });

    if (args.seed?.trim()) {
      params.set("seed", args.seed.trim());
    }

    if (args.locale?.trim()) {
      params.set("locale", args.locale.trim());
    }

    const headers = new Headers();
    const tenantSlug = getStoredTenantSlug();

    if (tenantSlug) {
      headers.set("X-Tenant-Slug", tenantSlug);
    }

    const res = await fetch(
      `/api/contracts/${args.contractId}/sample/?${params.toString()}`,
      { method: "GET", credentials: "include", headers },
    );

    if (!res.ok) {
      const text = await res.text();
      return rejectWithValue(text || `Request failed (${res.status})`);
    }

    const disposition = res.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const filename =
      match?.[1] || `contract_${args.contractId}_sample.${args.format}`;

    const blob = await res.blob();
    if (args.triggerDownload) {
      triggerBrowserDownload(blob, filename);
    }

    const previewText =
      args.format === "csv" || args.format === "json"
        ? await blob.text()
        : `Binary ${args.format.toUpperCase()} (${blob.size} bytes) generated.`;

    return { filename, previewText };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : "Failed to generate sample file",
    );
  }
});
