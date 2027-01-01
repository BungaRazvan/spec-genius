from rest_framework import serializers

from accounts.models import Tenant, TenantMembership
from accounts.features import resolve_features
from contracts.services.file_validation.limits import max_upload_bytes

from .user import UserSerializer


class TenantSerializer(serializers.ModelSerializer):
    features = serializers.SerializerMethodField()
    auth_policy_options = serializers.SerializerMethodField()
    supports_teams = serializers.BooleanField(read_only=True)
    supports_sso_and_branding = serializers.BooleanField(read_only=True)
    max_upload_bytes = serializers.SerializerMethodField()

    def get_max_upload_bytes(self, obj: Tenant) -> int:
        return max_upload_bytes(obj)

    def get_features(self, obj: Tenant) -> dict[str, bool]:
        return resolve_features(obj)

    def get_auth_policy_options(self, obj: Tenant) -> list[dict[str, str]]:
        return [
            {"value": value, "label": label}
            for value, label in Tenant.AuthPolicy.choices
        ]

    class Meta:
        model = Tenant
        fields = [
            "id",
            "name",
            "slug",
            "account_type",
            "auth_policy",
            "auth_policy_options",
            "allowed_email_domains",
            "branding",
            "feature_flags",
            "features",
            "supports_teams",
            "supports_sso_and_branding",
            "supports_custom_roles",
            "max_upload_bytes",
        ]
        # The plan and its features are changed by staff, never by the workspace.
        read_only_fields = ["id", "slug", "account_type", "feature_flags"]


class TenantMembershipSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    tenant = TenantSerializer(read_only=True)
    permissions = serializers.SerializerMethodField()

    def get_permissions(self, obj: TenantMembership) -> list[str]:
        return obj.effective_permissions()

    class Meta:
        model = TenantMembership
        fields = ["id", "tenant", "user", "role", "permissions", "joined_at"]
        read_only_fields = ["id", "tenant", "user", "joined_at"]


class TenantMemberAddSerializer(serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.ChoiceField(
        choices=TenantMembership.Role.choices,
        default=TenantMembership.Role.EDITOR,
    )


class TenantMemberRoleUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=TenantMembership.Role.choices)


class WorkspaceCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255, trim_whitespace=True)
