export type AccountType = "personal" | "enterprise" | "demo";
export type AuthPolicy = "standard" | "sso_optional" | "sso_enforced";
export type TenantRole = "owner" | "admin" | "editor" | "viewer";
export type TeamRole = "lead" | "member";

export interface SelectOption {
  [key: string]: string | number;
}

export interface WorkspaceOptions {
  domains: SelectOption[];
  statuses: SelectOption[];
  directions: SelectOption[];
  formats: SelectOption[];
  delivery_methods: SelectOption[];
  cadences: SelectOption[];
  party_types: SelectOption[];
  field_types: SelectOption[];
  sensitivities: SelectOption[];
  encodings: SelectOption[];
  line_endings: SelectOption[];
}

export interface UserProfile {
  id: string;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  is_demo_user: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  account_type: AccountType;
  auth_policy: AuthPolicy;
  auth_policy_options: SelectOption[];
  allowed_email_domains: string[];
  branding: Record<string, string>;
  supports_teams: boolean;
  supports_sso_and_branding: boolean;
  features: Record<string, boolean>;
  // Largest file this workspace can test.
  max_upload_bytes?: number;
  // "unrestricted", "subscribed", "trialing" or "locked" (read-only).
  plan_state?: "unrestricted" | "subscribed" | "trialing" | "locked";
  trial_ends_at?: string | null;
  intended_plan?: "solo" | "team" | "";
  // The owner has not been through the welcome step.
  needs_setup?: boolean;
}

export interface TenantMembership {
  id: string;
  tenant: Tenant;
  user?: UserProfile;
  role: TenantRole;
  permissions: string[];
  joined_at?: string;
}

export interface TeamMember {
  id: string;
  membership: TenantMembership;
  role: TeamRole;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  description?: string;
  members?: TeamMember[];
}

export interface MeResponse {
  user: UserProfile;
  active_tenant: Tenant | null;
  active_role: TenantRole | null;
  active_permissions: string[];
  active_features: Record<string, boolean>;
  options: WorkspaceOptions;
  workspaces: TenantMembership[];
}
