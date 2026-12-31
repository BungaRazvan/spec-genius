import type { ContractFormat } from "@/types/contract";

export const FILE_EXTENSIONS: Record<ContractFormat, string> = {
  csv: "csv",
  txt: "txt",
  excel: "xlsx",
  json: "json",
};

const MB = 1024 * 1024;

export const formatSize = (bytes: number) =>
  bytes >= 1024 * MB
    ? `${+(bytes / (1024 * MB)).toFixed(1)} GB`
    : `${Math.round(bytes / MB)} MB`;
