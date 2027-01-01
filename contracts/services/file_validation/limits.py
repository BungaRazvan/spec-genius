"""How large a file each workspace may test."""

from typing import Optional

from accounts import plan
from accounts.models import Tenant

MB = 1024 * 1024
# Anything bigger is tested by a background worker.
BACKGROUND_OVER_BYTES = 5 * MB
DEFAULT_MAX_MB = 5
ENTERPRISE_MAX_MB = 2048
DEFAULT_MAX_ROWS = 10_000
MAX_ACTIVE_JOBS = 2


def _paid_alone(tenant) -> bool:
    """On a trial, or paying for the Personal plan."""
    current = plan.state(tenant)

    return current == plan.TRIALING or (
        current == plan.SUBSCRIBED
        and tenant.account_type == Tenant.AccountType.PERSONAL
    )


def max_upload_bytes(tenant) -> int:
    if tenant.max_upload_mb:
        return tenant.max_upload_mb * MB

    if _paid_alone(tenant):
        return plan.SOLO_MAX_MB * MB

    if tenant.account_type == Tenant.AccountType.ENTERPRISE:
        return ENTERPRISE_MAX_MB * MB

    return DEFAULT_MAX_MB * MB


def max_rows(tenant) -> Optional[int]:
    """None means no row limit."""
    if _paid_alone(tenant) or tenant.account_type == Tenant.AccountType.ENTERPRISE:
        return None

    return DEFAULT_MAX_ROWS
