# accounts/features.py
from accounts import plan
from accounts.models import Tenant

PLAN_DEFAULT_FEATURES: dict[str, dict[str, bool]] = {
    Tenant.AccountType.PERSONAL: {
        "teams": False,
        "custom_roles": False,
        "sso_branding": False,
        "version_diffs": False,
        "demo_sandbox": False,
        "sample_generation": True,
        "file_validation": True,
        "ai_providers": False,
        "client_review": True,
    },
    Tenant.AccountType.ENTERPRISE: {
        "teams": True,
        "custom_roles": True,
        "sso_branding": True,
        "version_diffs": True,
        "demo_sandbox": False,
        "sample_generation": True,
        "file_validation": True,
        "ai_providers": True,
        "client_review": True,
    },
    Tenant.AccountType.DEMO: {
        "teams": True,
        "custom_roles": True,
        "sso_branding": False,
        "version_diffs": True,
        "demo_sandbox": True,
        "sample_generation": True,
        "file_validation": True,
        "ai_providers": True,
        "client_review": True,
    },
}


def resolve_features(tenant: Tenant | None) -> dict[str, bool]:
    if tenant is None:
        return {}

    base = dict(PLAN_DEFAULT_FEATURES.get(plan.tier(tenant), {}))

    # The paid Personal plan includes version comparison.
    if (
        tenant.account_type == Tenant.AccountType.PERSONAL
        and plan.state(tenant) in (plan.SUBSCRIBED, plan.LOCKED)
    ):
        base["version_diffs"] = True
    overrides = tenant.feature_flags or {}

    for key, value in overrides.items():
        if isinstance(value, bool):
            base[key] = value

    return base


def has_feature(tenant: Tenant | None, feature_key: str) -> bool:
    return bool(resolve_features(tenant).get(feature_key, False))
