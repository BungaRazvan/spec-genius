import uuid

from django.db import models
from django.utils.text import slugify


class Tenant(models.Model):
    class AccountType(models.TextChoices):
        PERSONAL = "personal", "Personal"
        ENTERPRISE = "enterprise", "Team"
        DEMO = "demo", "Demo"

    class IntendedPlan(models.TextChoices):
        SOLO = "solo", "Just me"
        TEAM = "team", "My team"

    class AuthPolicy(models.TextChoices):
        STANDARD = "standard", "Email / Social OAuth"
        SSO_OPTIONAL = "sso_optional", "SSO + Password Fallback"
        SSO_ENFORCED = "sso_enforced", "SSO Enforced (SAML / OIDC)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)

    slug = models.SlugField(unique=True)
    account_type = models.CharField(
        max_length=255, choices=AccountType.choices, default=AccountType.PERSONAL
    )
    max_upload_mb = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Largest file this workspace can test. Blank uses the plan's limit.",
    )
    auth_policy = models.CharField(
        max_length=255, choices=AuthPolicy.choices, default=AuthPolicy.STANDARD
    )

    allowed_email_domains = models.JSONField(default=list, blank=True)
    branding = models.JSONField(default=dict, blank=True)
    feature_flags = models.JSONField(default=dict, blank=True)

    expires_at = models.DateTimeField(null=True, blank=True)
    trial_ends_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Read-only after this unless subscribed. Blank gives free access.",
    )
    intended_plan = models.CharField(
        max_length=10, choices=IntendedPlan.choices, blank=True
    )
    setup_completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def supports_teams(self) -> bool:
        from accounts import plan

        return plan.tier(self) in {self.AccountType.ENTERPRISE, self.AccountType.DEMO}

    @property
    def supports_sso_and_branding(self) -> bool:
        from accounts import plan

        return plan.tier(self) == self.AccountType.ENTERPRISE

    @property
    def supports_custom_roles(self) -> bool:
        from accounts.features import has_feature

        return has_feature(self, "custom_roles")

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:40] or "workspace"
            self.slug = f"{base}-{uuid.uuid4().hex[:6]}"

        super().save(*args, **kwargs)


class TenantMembership(models.Model):
    class Meta:
        unique_together = ("tenant", "user")

    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Admin"
        EDITOR = "editor", "Editor"
        VIEWER = "viewer", "Viewer"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(
        Tenant, on_delete=models.CASCADE, related_name="memberships"
    )
    user = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="memberships"
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.EDITOR)

    custom_role = models.ForeignKey(
        "accounts.Role",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="memberships",
    )

    joined_at = models.DateTimeField(auto_now_add=True)

    def has_permission(
        self, perm_codename: str, default_roles: set[str] | None = None
    ) -> bool:
        if (
            self.custom_role_id
            and self.custom_role
            and self.custom_role.tenant_id == self.tenant_id
        ):
            return self.custom_role.has_perm(perm_codename)

        if default_roles is not None:
            return self.role in default_roles

        return False

    def effective_permissions(self) -> list[str]:
        from accounts import plan
        from accounts.features import has_feature

        permissions = {
            permission
            for permission, roles in PERMISSION_DEFAULT_ROLES.items()
            if self.has_permission(permission, default_roles=roles)
        }
        if (
            self.custom_role_id
            and self.custom_role
            and self.custom_role.tenant_id == self.tenant_id
        ):
            permissions.update(self.custom_role.permissions or [])

        if "accounts.view_tenant" in permissions:
            permissions.add("contracts.view_contract")
        if "accounts.edit_content" in permissions:
            permissions.update(
                {"contracts.create_contract", "contracts.edit_contract"}
            )
        if "accounts.manage_members" in permissions:
            permissions.add("contracts.delete_contract")

        feature_permissions = {
            "accounts.manage_teams": "teams",
            "accounts.manage_custom_roles": "custom_roles",
            "accounts.manage_sso_branding": "sso_branding",
            "contracts.view_diff": "version_diffs",
            "contracts.generate_sample": "sample_generation",
            "contracts.validate_file": "file_validation",
            "contracts.manage_reviews": "client_review",
            "accounts.manage_ai_providers": "ai_providers",
        }
        permissions = {
            permission
            for permission in permissions
            if permission not in feature_permissions
            or has_feature(self.tenant, feature_permissions[permission])
        }

        if not plan.is_writable(self.tenant):
            permissions -= plan.WRITE_PERMISSIONS

        return sorted(permissions)


PERMISSION_DEFAULT_ROLES: dict[str, set[str]] = {
    "accounts.view_tenant": {"owner", "admin", "editor", "viewer"},
    "accounts.update_tenant_settings": {"owner", "admin"},
    "accounts.manage_members": {"owner", "admin"},
    "accounts.manage_teams": {"owner", "admin"},
    "accounts.manage_custom_roles": {"owner", "admin"},
    "accounts.manage_sso_branding": {"owner", "admin"},
    "accounts.edit_content": {"owner", "admin", "editor"},
    "accounts.manage_ai_providers": {"owner", "admin"},
    "accounts.manage_billing": {"owner", "admin"},
    "contracts.list_parties": {"owner", "admin", "editor", "viewer"},
    "contracts.create_party": {"owner", "admin", "editor"},
    "contracts.list_contracts": {"owner", "admin", "editor", "viewer"},
    "contracts.create_contract": {"owner", "admin", "editor"},
    "contracts.view_contract": {"owner", "admin", "editor", "viewer"},
    "contracts.edit_contract": {"owner", "admin", "editor"},
    "contracts.delete_contract": {"owner", "admin"},
    "contracts.view_diff": {"owner", "admin", "editor", "viewer"},
    "contracts.generate_sample": {"owner", "admin", "editor"},
    "contracts.validate_file": {"owner", "admin", "editor", "viewer"},
    "contracts.manage_reviews": {"owner", "admin", "editor"},
}


class TenantInvite(models.Model):
    """Someone without an account, to be added once they confirm this address."""

    class Meta:
        unique_together = ("tenant", "email")

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name="invites")
    email = models.EmailField()
    role = models.CharField(
        max_length=20,
        choices=TenantMembership.Role.choices,
        default=TenantMembership.Role.EDITOR,
    )
    invited_by = models.ForeignKey(
        "accounts.User", null=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
