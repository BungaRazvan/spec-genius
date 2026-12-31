export type PartyType = "sender" | "receiver" | "both";
export type ContractDomain = "finance" | "healthcare" | "logistics" | "general";
export type ContractDirection = "ingest" | "export" | "bidirectional";
export type ContractStatus = "draft" | "active" | "deprecated";
export type ContractFormat = "csv" | "excel" | "json" | "txt";
export type ContractDeliveryMethod =
  | "sftp_pull"
  | "sftp_upload"
  | "manual_upload"
  | "api"
  | "object_storage";

export type FieldType =
  | "string"
  | "integer"
  | "decimal"
  | "date"
  | "datetime"
  | "boolean"
  | "enum";

export type FieldSensitivity = "none" | "pii" | "phi" | "financial";

export interface Party {
  id: string;
  name: string;
  code: string;
  party_type: PartyType;
  contact_email: string;
  notes: string;
  is_defunct: boolean;
  contract_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ValidationRules {
  min?: number;
  max?: number;
  min_length?: number;
  max_length?: number;
  format?: string | null;
  pattern?: string;
  allowed_values?: string[];
  [key: string]: unknown;
}

export interface SampleConfig {
  strategy?: "pattern" | "enum" | "range" | "fixed" | "faker";
  value?: string | number | boolean;
  number_format?: string;
  [key: string]: unknown;
}

export interface ContractField {
  id: string;
  // The same item across versions; missing until a new one is first saved.
  lineage_id?: string;
  record?: string;
  order: number;
  name: string;
  target_name: string;
  field_type: FieldType;
  required: boolean;
  nullable: boolean;
  sensitivity: FieldSensitivity;
  business_note: string;
  technical_note: string;
  validation_rules: ValidationRules;
  sample_config: SampleConfig;
  is_deprecated: boolean;
}

export interface ContractFieldDiscussionComment {
  id: string;
  body: string;
  author_name: string;
  created_at: string;
}

export interface RecordRule {
  rule: string;
  description?: string;
}

export interface ContractRecord {
  id: string;
  lineage_id?: string;
  contract?: string;
  name: string;
  description: string;
  order: number;
  format_settings: Record<string, unknown>;
  rules: RecordRule[];
  fields: ContractField[];
}

export interface ContractSchedule {
  id: string;
  name: string;
  cadence: "manual" | "hourly" | "daily" | "weekly" | "monthly" | "cron";
  timezone: string;
  cron_expression?: string;
  schedule_config: Record<string, unknown>;
  is_active: boolean;
}

export interface Contract {
  id: string;
  version_family: string;
  team: string | null;
  party: string | null;
  party_name?: string | null;
  party_detail?: Pick<Party, "id" | "name" | "code" | "party_type"> | null;
  title: string;
  slug: string;
  description: string;
  domain: ContractDomain;
  direction: ContractDirection;
  status: ContractStatus;
  version: string;
  format: ContractFormat;
  encoding: string;
  delivery_method: ContractDeliveryMethod;
  format_config: Record<string, unknown>;
  delivery_config: Record<string, unknown>;
  filename_pattern: string;
  is_defunct: boolean;
  revision?: number;
  schedules?: ContractSchedule[];
  records: ContractRecord[];
  created_at: string;
  updated_at: string;
}

export interface ContractListItem {
  id: string;
  version_family: string;
  title: string;
  slug: string;
  domain: ContractDomain;
  direction: ContractDirection;
  status: ContractStatus;
  version: string;
  format: ContractFormat;
  encoding: string;
  delivery_method: ContractDeliveryMethod;
  party: string | null;
  party_name?: string | null;
  team: string | null;
  team_name?: string | null;
  filename_pattern: string;
  record_count?: number;
  is_defunct: boolean;
  updated_at: string;
}

export interface ContractFilters {
  search?: string;
  status?: ContractStatus | "";
  format?: ContractFormat | "";
  party?: string;
  team?: string;
}

// What the server worked out from a sample file; nothing is saved yet.
export interface ImportPreview {
  format: ContractFormat;
  encoding: string;
  format_config: Record<string, unknown>;
  records: (Omit<ContractRecord, "id" | "fields"> & {
    fields: Omit<ContractField, "id">[];
  })[];
  rows_read: number;
  warnings: string[];
}
