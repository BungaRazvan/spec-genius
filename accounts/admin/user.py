from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from accounts.models import User
from .tenant import TenantMembershipInline


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = (
        "email",
        "name",
        "is_active",
        "can_login",
        "is_defunct",
        "is_demo_user",
        "defunct_at",
        "date_joined",
    )
    list_filter = (
        "is_active",
        "can_login",
        "is_defunct",
        "is_demo_user",
        "is_staff",
        "is_superuser",
    )
    search_fields = ("email", "name", "first_name", "last_name", "username")
    ordering = ("-date_joined",)
    readonly_fields = ("id", "date_joined", "last_login")
    autocomplete_fields = ("defunct_by",)

    fieldsets = (
        (None, {"fields": ("id", "email", "username", "password")}),
        ("Personal info", {"fields": ("name", "first_name", "last_name")}),
        (
            "Status & Audit",
            {
                "fields": (
                    "is_active",
                    "can_login",
                    "is_defunct",
                    "defunct_at",
                    "defunct_by",
                    "is_demo_user",
                )
            },
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "name",
                    "password1",
                    "password2",
                    "can_login",
                    "is_demo_user",
                ),
            },
        ),
    )

    inlines = [TenantMembershipInline]
