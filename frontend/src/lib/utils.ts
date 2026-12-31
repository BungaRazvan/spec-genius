import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { ApiError } from "./api";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function createActions(prefix: string, types: string[]) {
  const results: Record<string, string> = {};

  types.forEach((type) => {
    results[type] = `${prefix}.${type}`;
  });

  return results;
}

export const extractError = (err: unknown): string =>
  err instanceof ApiError ? err.message : "Unexpected contracts error";
