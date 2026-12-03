import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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
