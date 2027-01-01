"""A workspace's look, as far as anyone outside its settings needs it."""

import re

from rest_framework.exceptions import ValidationError

from accounts.features import has_feature

LIMITS = {"logo_initials": 3, "portal_footer": 200, "custom_domain": 253}
HEX_COLOR = re.compile(r"#[0-9a-fA-F]{6}")


def public_branding(tenant) -> dict | None:
    """What clients see; nothing unless the plan includes branding."""
    if not has_feature(tenant, "sso_branding"):
        return None

    branding = tenant.branding or {}
    return {
        key: str(branding.get(key, ""))
        for key in ("primary_color", "logo_initials", "portal_footer")
    }


def validate_branding(value) -> dict:
    if not isinstance(value, dict):
        raise ValidationError("Branding must be an object.")

    color = value.get("primary_color")
    if color and not (isinstance(color, str) and HEX_COLOR.fullmatch(color)):
        raise ValidationError("The accent color must look like #4f46e5.")

    for key, limit in LIMITS.items():
        text = value.get(key, "")
        if not isinstance(text, str) or len(text) > limit:
            name = key.replace("_", " ")
            raise ValidationError(f"The {name} can be up to {limit} characters.")

    return value
