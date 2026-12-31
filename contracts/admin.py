from django.contrib import admin

from contracts.models import (
    Contract,
    ContractField,
    ContractRecord,
    ContractSchedule,
    Party,
)


class ContractScheduleInline(admin.TabularInline):
    model = ContractSchedule
    extra = 0
    fields = (
        "name",
        "cadence",
        "timezone",
        "cron_expression",
        "schedule_config",
        "is_active",
    )


class ContractRecordInline(admin.TabularInline):
    model = ContractRecord
    extra = 0
    fields = ("order", "name", "description", "format_settings", "rules")
    show_change_link = True


class ContractFieldInline(admin.TabularInline):
    model = ContractField
    extra = 0
    fields = (
        "order",
        "name",
        "target_name",
        "field_type",
        "required",
        "nullable",
        "sensitivity",
        "is_deprecated",
        "validation_rules",
        "sample_config",
    )


@admin.register(Party)
class PartyAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "code",
        "tenant",
        "party_type",
        "contact_email",
        "is_defunct",
        "updated_at",
    )
    list_filter = ("party_type", "is_defunct", "tenant__account_type")
    search_fields = ("name", "code", "contact_email", "tenant__name", "tenant__slug")
    autocomplete_fields = ("tenant", "created_by")
    readonly_fields = ("id", "created_at", "updated_at")
    ordering = ("name",)


@admin.register(Contract)
class ContractAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "version",
        "status",
        "format",
        "encoding",
        "delivery_method",
        "tenant",
        "team",
        "party",
        "is_defunct",
        "updated_at",
    )
    list_filter = (
        "kind",
        "status",
        "format",
        "delivery_method",
        "domain",
        "direction",
        "is_defunct",
        "tenant__account_type",
    )
    search_fields = (
        "title",
        "slug",
        "description",
        "tenant__name",
        "team__name",
        "party__name",
        "party__code",
    )
    autocomplete_fields = ("tenant", "team", "party", "created_by")
    readonly_fields = ("id", "created_at", "updated_at")
    prepopulated_fields = {"slug": ("title",)}
    ordering = ("-updated_at",)
    inlines = [ContractScheduleInline, ContractRecordInline]


@admin.register(ContractSchedule)
class ContractScheduleAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "contract",
        "cadence",
        "timezone",
        "cron_expression",
        "is_active",
    )
    list_filter = ("cadence", "is_active", "contract__tenant__account_type")
    search_fields = ("name", "contract__title", "cron_expression")
    autocomplete_fields = ("contract",)
    readonly_fields = ("id",)


@admin.register(ContractRecord)
class ContractRecordAdmin(admin.ModelAdmin):
    list_display = ("name", "contract", "order", "field_count")
    list_filter = ("contract__format", "contract__tenant__account_type")
    search_fields = ("name", "description", "contract__title")
    autocomplete_fields = ("contract",)
    readonly_fields = ("id",)
    ordering = ("contract", "order", "name")
    inlines = [ContractFieldInline]

    @admin.display(description="Fields")
    def field_count(self, obj):
        return obj.fields.count()


@admin.register(ContractField)
class ContractFieldAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "target_name",
        "record",
        "order",
        "field_type",
        "required",
        "nullable",
        "sensitivity",
        "is_deprecated",
    )
    list_filter = (
        "field_type",
        "required",
        "nullable",
        "sensitivity",
        "is_deprecated",
        "record__contract__format",
    )
    search_fields = (
        "name",
        "target_name",
        "business_note",
        "technical_note",
        "record__name",
        "record__contract__title",
    )
    autocomplete_fields = ("record",)
    readonly_fields = ("id",)
    ordering = ("record", "order", "name")
