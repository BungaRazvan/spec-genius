import rules

from accounts import plan
from accounts.features import has_feature
from accounts.models import Tenant

ADMIN_ROLES = {"owner", "admin"}
WRITE_ROLES = {"owner", "admin", "editor"}


def _get_membership(user, tenant):
    if not user or not user.is_authenticated or tenant is None:
        return None

    return tenant.memberships.select_related("custom_role").filter(user=user).first()


def feature_enabled(feature_name: str):
    @rules.predicate
    def _predicate(user, tenant):
        if not user or not user.is_authenticated or tenant is None:
            return False
        return has_feature(tenant, feature_name)

    return _predicate


@rules.predicate
def workspace_writable(user, obj):
    """False once the trial or subscription has ended. Takes a workspace or
    anything that belongs to one."""
    tenant = obj if isinstance(obj, Tenant) else getattr(obj, "tenant", None)

    return tenant is not None and plan.is_writable(tenant)


@rules.predicate
def has_tenant(user, tenant):
    return _get_membership(user, tenant) is not None


@rules.predicate
def is_tenant_admin(user, tenant):
    membership = _get_membership(user, tenant)
    if not membership:
        return False

    return membership.has_permission(
        "accounts.manage_members", default_roles=ADMIN_ROLES
    )


@rules.predicate
def can_edit_in_tenant(user, tenant):
    membership = _get_membership(user, tenant)
    if not membership:
        return False

    return membership.has_permission("accounts.edit_content", default_roles=WRITE_ROLES)


@rules.predicate
def is_team_member(user, team):
    if not user or not user.is_authenticated or team is None:
        return False

    if is_tenant_admin(user, team.tenant):
        return True

    return team.members.filter(membership__user=user).exists()


@rules.predicate
def has_ai_provider_access(user, tenant):
    membership = _get_membership(user, tenant)
    if not membership:
        return False

    return membership.has_permission(
        "accounts.manage_ai_providers", default_roles=ADMIN_ROLES
    )


@rules.predicate
def has_billing_access(user, tenant):
    membership = _get_membership(user, tenant)
    if not membership:
        return False

    return membership.has_permission(
        "accounts.manage_billing", default_roles=ADMIN_ROLES
    )


rules.add_perm("accounts.view_tenant", has_tenant)
rules.add_perm(
    "accounts.manage_ai_providers",
    feature_enabled("ai_providers") & has_ai_provider_access & workspace_writable,
)
rules.add_perm(
    "accounts.update_tenant_settings",
    has_tenant & is_tenant_admin & workspace_writable,
)
rules.add_perm("accounts.manage_members", has_tenant & is_tenant_admin)
rules.add_perm(
    "accounts.manage_teams",
    has_tenant & feature_enabled("teams") & is_tenant_admin & workspace_writable,
)
rules.add_perm(
    "accounts.manage_custom_roles",
    has_tenant & feature_enabled("custom_roles") & is_tenant_admin & workspace_writable,
)
rules.add_perm(
    "accounts.manage_sso_branding",
    has_tenant & feature_enabled("sso_branding") & is_tenant_admin & workspace_writable,
)
rules.add_perm("accounts.manage_billing", has_tenant & has_billing_access)
rules.add_perm(
    "accounts.edit_content", has_tenant & can_edit_in_tenant & workspace_writable
)
rules.add_perm("accounts.view_team", is_team_member)
