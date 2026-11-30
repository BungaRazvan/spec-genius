import uuid

from django.db import models
from django.utils.text import slugify


class Tenant(models.Model):
    class AccountType(models.TextChoices):
        PERSONAL = "personal", "Personal"
        ENTERPRISE = "enterprise", "Enterprise"
        DEMO = "demo", "Demo"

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
    auth_policy = models.CharField(
        max_length=255, choices=AuthPolicy.choices, default=AuthPolicy.STANDARD
    )

    allowed_email_domains = models.JSONField(default=list, blank=True)
    branding = models.JSONField(default=dict, blank=True)
    feature_flags = models.JSONField(default=dict, blank=True)

    expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def supports_teams(self) -> bool:
        return self.account_type in {self.AccountType.ENTERPRISE, self.AccountType.DEMO}

    @property
    def supports_sso_and_branding(self) -> bool:
        return self.account_type == self.AccountType.ENTERPRISE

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
