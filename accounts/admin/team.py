from django.contrib import admin

from accounts.models import Team, TeamMembership


class TeamMembershipInline(admin.TabularInline):
    model = TeamMembership
    extra = 0
    autocomplete_fields = ["membership"]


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
