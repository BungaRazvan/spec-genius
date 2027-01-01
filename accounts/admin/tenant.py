from django.contrib import admin

from accounts.models import Tenant, TenantMembership
from .role import RoleInline


from accounts.features import PLAN_DEFAULT_FEATURES, resolve_features
from django import forms
from core.permissions_catalog import AVAILABLE_FEATURE_FLAGS, AVAILABLE_PERMISSIONS


class TenantAdminForm(forms.ModelForm):
    enabled_flags = forms.MultipleChoiceField(
        choices=AVAILABLE_FEATURE_FLAGS,
        widget=forms.CheckboxSelectMultiple,
        required=False,
        label="Feature flags",
        help_text="Checked flags are saved as true; unchecked flags are saved as false.",
    )

    class Meta:
        model = Tenant
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        tenant = (
            self.instance
            if hasattr(self.instance, "account_type")
            else getattr(self.instance, "tenant", None)
        )
        if tenant and tenant.pk:
            resolved = resolve_features(tenant)
            self.initial["enabled_flags"] = [
                key for key, _ in AVAILABLE_FEATURE_FLAGS if resolved.get(key)
            ]

    def save(self, commit=True):
        instance = super().save(commit=False)
        selected = set(self.cleaned_data.get("enabled_flags", []))
        overrides = dict(instance.feature_flags or {})

        plan = PLAN_DEFAULT_FEATURES.get(instance.account_type, {})
        # What the form showed, so that changing the plan alone pins nothing.
        shown = set(self.initial.get("enabled_flags", []))

        for key, _ in AVAILABLE_FEATURE_FLAGS:
            chosen = key in selected
            # Store only what staff changed away from the plan, so that the
            # rest still follows it when a subscription starts or ends.
            if key in overrides or (instance.pk and chosen != (key in shown)):
                if chosen == plan.get(key, False):
                    overrides.pop(key, None)
                else:
                    overrides[key] = chosen

        instance.feature_flags = overrides

        if commit:
            instance.save()

        return instance


class TenantMembershipInline(admin.TabularInline):
    model = TenantMembership
    form = TenantAdminForm
    extra = 0
    autocomplete_fields = ["user", "tenant"]
    readonly_fields = ["joined_at"]


@admin.register(Tenant)
class TenantAdmin(admin.ModelAdmin):
    form = TenantAdminForm
    list_display = (
        "name",
        "slug",
        "account_type",
        "trial_ends_at",
        "auth_policy",
        "member_count",
        "created_at",
    )
    list_filter = ("account_type", "auth_policy", "created_at")
    search_fields = ("name", "slug", "memberships__user__email")
    readonly_fields = ("id", "created_at")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [TenantMembershipInline, RoleInline]

    @admin.display(description="Members")
    def member_count(self, obj):
        return obj.memberships.count()


@admin.register(TenantMembership)
class TenantMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "tenant", "role", "joined_at")
    list_filter = ("role", "tenant__account_type")
    search_fields = ("user__email", "user__name", "tenant__name", "tenant__slug")
    autocomplete_fields = ["user", "tenant"]
    readonly_fields = ("id", "joined_at")
