"""What a workspace's trial or subscription allows. The one place that decides."""

from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from accounts.models.tenant import Tenant, TenantMembership

TRIAL_DAYS = 14
TRIAL_SEATS = 5
# Largest test file on a trial or the Personal plan.
SOLO_MAX_MB = 500

UNRESTRICTED = "unrestricted"
SUBSCRIBED = "subscribed"
TRIALING = "trialing"
LOCKED = "locked"

# Taken away when neither a trial nor a subscription is running.
WRITE_PERMISSIONS = frozenset(
    {
        "accounts.update_tenant_settings",
        "accounts.edit_content",
        "accounts.manage_teams",
        "accounts.manage_custom_roles",
        "accounts.manage_sso_branding",
        "accounts.manage_ai_providers",
        "contracts.create_party",
        "contracts.edit_party",
        "contracts.create_contract",
        "contracts.edit_contract",
        "contracts.delete_contract",
        "contracts.generate_sample",
        "contracts.validate_file",
        "contracts.manage_reviews",
    }
)
LOCKED_MESSAGE = "This workspace is read-only. Choose a plan to make changes."


def billing_enabled() -> bool:
    return bool(
        settings.STRIPE_SECRET_KEY
        and settings.STRIPE_PERSONAL_PRICE_ID
        and settings.STRIPE_TEAM_PRICE_ID
    )


def state(tenant: Tenant) -> str:
    if not billing_enabled() or tenant.account_type == Tenant.AccountType.DEMO:
        return UNRESTRICTED

    account = getattr(tenant, "billing", None)

    if account and account.is_live:
        return SUBSCRIBED

    # Left empty for workspaces that staff give free access to.
    if not tenant.trial_ends_at:
        return UNRESTRICTED

    return TRIALING if tenant.trial_ends_at > timezone.now() else LOCKED


def is_writable(tenant: Tenant) -> bool:
    return state(tenant) != LOCKED


def tier(tenant: Tenant) -> str:
    """The account type whose features apply. A trial gets the Team ones."""
    if state(tenant) == TRIALING:
        return Tenant.AccountType.ENTERPRISE

    return tenant.account_type


def seat_limit(tenant: Tenant) -> int | None:
    """How many members the workspace may have. None means no limit."""
    current = state(tenant)

    if current == TRIALING:
        return TRIAL_SEATS

    # With billing off there would be no way to lift a limit.
    if not billing_enabled() or tenant.account_type != Tenant.AccountType.PERSONAL:
        return None

    return 1


def new_trial_end(user):
    """The trial end for a workspace this user is creating.

    Only their first one gets a trial; otherwise a new workspace would be a new
    trial. Call before the user's membership is added.
    """
    owns_one = TenantMembership.objects.filter(
        user=user, role=TenantMembership.Role.OWNER
    ).exists()

    return timezone.now() + timedelta(days=0 if owns_one else TRIAL_DAYS)
