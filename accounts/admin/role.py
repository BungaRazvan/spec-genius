from django.contrib import admin

from accounts.models import Role
from django import forms

from core.permissions_catalog import AVAILABLE_FEATURE_FLAGS, AVAILABLE_PERMISSIONS


class RoleAdminForm(forms.ModelForm):
    permissions = forms.MultipleChoiceField(
        choices=AVAILABLE_PERMISSIONS,
        widget=forms.CheckboxSelectMultiple,
        required=False,
    )

    class Meta:
        model = Role
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        if self.instance and self.instance.pk:
            self.initial["permissions"] = self.instance.permissions or []

    def clean_permissions(self):
        return list(self.cleaned_data["permissions"])


class RoleInline(admin.TabularInline):
    model = Role
    form = RoleAdminForm
    extra = 0
    fields = ("name", "description", "permissions", "is_system")


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    form = RoleAdminForm
    list_display = ("name", "tenant", "is_system", "permission_count", "created_at")
    list_filter = ("is_system", "tenant__account_type")
    search_fields = ("name", "description", "tenant__name", "tenant__slug")
    autocomplete_fields = ("tenant",)
    readonly_fields = ("id", "created_at")

    @admin.display(description="Permissions")
    def permission_count(self, obj):
        return len(obj.permissions or [])
