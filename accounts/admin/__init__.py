# accounts/admin.py
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from accounts.models import Role, Team, TeamMembership, Tenant, TenantMembership, User


class RoleInline(admin.TabularInline):
    model = Role
    extra = 0
    fields = ("name", "description", "permissions", "is_system")


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("name", "tenant", "is_system", "permission_count", "created_at")
    list_filter = ("is_system", "tenant__account_type")
    search_fields = ("name", "description", "tenant__name", "tenant__slug")
    autocomplete_fields = ("tenant",)
    readonly_fields = ("id", "created_at")

    @admin.display(description="Permissions")
    def permission_count(self, obj):
        return len(obj.permissions or [])


class TenantMembershipInline(admin.TabularInline):
    model = TenantMembership
    extra = 0
    autocomplete_fields = ["user", "tenant"]
    readonly_fields = ["joined_at"]


class TeamMembershipInline(admin.TabularInline):
    model = TeamMembership
    extra = 0
    autocomplete_fields = ["membership"]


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


@admin.register(Tenant)
class TenantAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "slug",
        "account_type",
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


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "tenant", "member_count")
    list_filter = ("tenant__account_type",)
    search_fields = ("name", "slug", "tenant__name")
    autocomplete_fields = ["tenant"]
    readonly_fields = ("id",)
    prepopulated_fields = {"slug": ("name",)}
    inlines = [TeamMembershipInline]

    @admin.display(description="Members")
    def member_count(self, obj):
        return obj.members.count()
