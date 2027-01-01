import type { WorkspaceOptions } from "./accounts";
import type { ContractRecord, ContractSchedule } from "./contract";

export interface ReviewChange {
  key: string;
  value_hash: string;
  status: "pending" | "conflict" | "applied" | "accepted" | "declined";
  scope: string;
  impact: "breaking" | "additive" | "note";
  summary: string;
  record_name: string | null;
  field_name: string | null;
  record_lineage: string | null;
  field_lineage: string | null;
  old_value: unknown;
  new_value: unknown;
}

export interface Approval {
  name: string;
  approved_at: string;
  /** False once the draft has changed since. */
  current: boolean;
}

export interface Approvals {
  team: Approval | null;
  client: Approval | null;
}

export interface ReviewComment {
  id: string;
  body: string;
  record_lineage: string | null;
  field_lineage: string | null;
  visibility: "internal" | "shared";
  author_name: string;
  from_client: boolean;
  // Written by whoever is reading.
  is_own: boolean;
  created_at: string;
  resolved_at: string | null;
  parent: string | null;
}

export interface ReviewMember {
  id: string;
  name: string;
}

export type WaitingOn = "team" | "client" | "nobody";

export interface ReviewSummary {
  id: string;
  contract_id: string;
  title: string;
  version: string;
  party_name: string | null;
  owner_id: string | null;
  owner_name: string | null;
  waiting_on: WaitingOn;
  open_threads: number;
}

export interface ReviewParticipant {
  id: string;
  name: string;
  email: string;
  joined: boolean;
  revoked: boolean;
}

export interface TeamReview {
  id: string;
  status: "open" | "published";
  content_hash: string;
  owner: string | null;
  waiting_on: WaitingOn;
  override_reason: string;
  approvals: Approvals;
  participants: ReviewParticipant[];
  proposal: {
    id: string;
    status: "submitted" | "resolved";
    submitted_at: string;
    changes: ReviewChange[];
  } | null;
}

export interface TeamReviewResponse {
  review: TeamReview | null;
  can_manage: boolean;
  members: ReviewMember[];
  link?: string;
}

/** A field or record as a client sees it: ids are the same in every copy. */
export type PortalRecord = ContractRecord & { lineage_id: string };

export interface LiveChange {
  key: string;
  scope: string;
  impact: "breaking" | "additive" | "note";
  summary: string;
  record_name: string | null;
  field_name: string | null;
  old_value: unknown;
  new_value: unknown;
  author: string | null;
  from_client: boolean;
  can_revert: boolean;
}

export interface LiveSession {
  active: boolean;
  started_at: string | null;
  changes: LiveChange[];
}

export interface PortalContract {
  id: string;
  title: string;
  description: string;
  version: string;
  status: "draft" | "active" | "deprecated";
  direction: string;
  format: "csv" | "excel" | "json" | "txt";
  encoding: string;
  delivery_method: string;
  filename_pattern: string;
  format_config: Record<string, unknown>;
  party_name: string | null;
  schedules: Array<
    Pick<ContractSchedule, "name" | "cadence" | "timezone" | "cron_expression">
  >;
  records: PortalRecord[];
}

export interface PortalReview {
  id: string;
  status: "open" | "published";
  workspace: string;
  branding: Branding | null;
  options: WorkspaceOptions;
  content_hash: string;
  approvals: Approvals;
  // The team has opened the draft for editing together.
  live: boolean;
  contract: PortalContract;
  proposal: {
    status: "editing" | "submitted";
    contract: PortalContract;
    changes: ReviewChange[];
    draft_moved_on: boolean;
  } | null;
  decided: ReviewChange[];
}

export interface Branding {
  primary_color: string;
  logo_initials: string;
  portal_footer: string;
}

export interface PortalHome {
  user: { name: string; email: string; has_password: boolean };
  reviews: Array<{
    id: string;
    title: string;
    version: string;
    status: "open" | "published";
    workspace: string;
  branding: Branding | null;
  }>;
}
