import type { ContractDeliveryMethod, FieldType } from "./contract";

export interface FieldLink {
  record: string; // lineage ids
  field: string;
}

export interface ModelField {
  id: string;
  lineage_id: string;
  name: string;
  field_type: FieldType;
  is_primary_key: boolean;
  is_unique: boolean;
  references: Partial<FieldLink>;
}

export interface ModelRecord {
  id: string;
  lineage_id: string;
  name: string;
  fields: ModelField[];
}

export interface DataModel {
  revision: number;
  records: ModelRecord[];
}

export type FieldKeys = Pick<ModelField, "id"> &
  Partial<Pick<ModelField, "is_primary_key" | "is_unique" | "references">>;

export type SqlDialect = "mysql" | "postgres";

export interface SqlPreview {
  records: {
    name: string;
    skipped: boolean;
    fields: {
      name: string;
      field_type: FieldType;
      required: boolean;
      is_primary_key: boolean;
      is_unique: boolean;
      link: string | null;
    }[];
  }[];
  warnings: string[];
}

export const STEP_TYPES = {
  file_arrives: "File arrives",
  validate: "Validate",
  transform: "Transform",
  load: "Load",
  deliver: "Send to partner",
  notify: "Notify",
  archive: "Archive",
  quarantine: "Quarantine",
  custom: "Custom step",
} as const;

export type StepType = keyof typeof STEP_TYPES;
export type Outcome = "" | "success" | "failure";

export interface WorkflowStep {
  id: string;
  type: StepType;
  label: string;
  note: string;
  x: number;
  y: number;
}

export interface WorkflowConnection {
  id: string;
  source: string;
  target: string;
  outcome: Outcome;
}

export interface Workflow {
  nodes: WorkflowStep[];
  edges: WorkflowConnection[];
}

export interface WorkflowDocument {
  revision: number;
  workflow: Partial<Workflow>;
}

export interface DeliveryProfile {
  id: string;
  name: string;
  method: ContractDeliveryMethod;
  host: string;
  port: number | null;
  path: string;
  url: string;
  bucket: string;
  notes: string;
}

export interface DeliveryProfileDocument {
  revision: number;
  // The contract's own copy, taken when the profile was chosen.
  profile: {
    profile_id?: string;
    profile_name?: string;
    party_id?: string;
    method?: ContractDeliveryMethod;
    host?: string;
    port?: number;
    path?: string;
    url?: string;
    bucket?: string;
  };
  options: Pick<DeliveryProfile, "id" | "name" | "method">[];
}
