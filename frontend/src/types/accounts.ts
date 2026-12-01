export type AccountType = "personal" | "enterprise" | "demo";
export type AuthPolicy = "standard" | "sso_optional" | "sso_enforced";
export type TenantRole = "owner" | "admin" | "editor" | "viewer";
export type TeamRole = "lead" | "member";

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
  allowed_email_domains: string[];
  branding: Record<string, string>;
  supports_teams: boolean;
  supports_sso_and_branding: boolean;
}

export interface TenantMembership {
  id: string;
  tenant: Tenant;
  user?: UserProfile;
  role: TenantRole;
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
  workspaces: TenantMembership[];
}
