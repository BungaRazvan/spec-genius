import type { ContractListItem, ContractStatus } from "../../types/contract";

export type ChangeImpact = "breaking" | "additive" | "note";

export type ImpactFilter = "all" | ChangeImpact;

export type OrderedVersions = Array<{
  id: string;
  version: string;
  status: ContractStatus;
  description?: string;
  updated_at: string;
  updated_by_name?: string;
  created_by_name?: string;
}>;

export interface ContractDiffChange {
  impact: ChangeImpact;
  category: "contract" | "record" | "field" | "delivery";
  scope: string;
  record_name: string | null;
  field_name: string | null;
  summary: string;
  old_value?: unknown;
  new_value?: unknown;
  changed_at?: string;
  changed_by_name?: string;
}

export interface ContractDiffResponse {
  base: { id: string; version: string; status: string; title: string } | null;
  target: {
    id: string;
    version: string;
    status: string;
    title: string;
    updated_by?: string | null;
    updated_at?: string | null;
  };
  summary: {
    breaking: number;
    additive: number;
    note: number;
    total: number;
  };
  changes: ContractDiffChange[];
}

export interface ContractVersionHistoryProps {
  contract: ContractListItem;
  versions: ContractListItem[];
  isDirty: boolean;
  canCreateDraft?: boolean;
  onOpenNewVersionDialog?: (sourceVersion: string) => void;
}
