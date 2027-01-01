from django.contrib import admin

from billing.models import BillingAccount


@admin.register(BillingAccount)
class BillingAccountAdmin(admin.ModelAdmin):
    list_display = ("tenant", "status", "seats", "current_period_end")
    list_filter = ("status",)
    search_fields = ("tenant__name", "customer_id", "subscription_id")
    # Copied from Stripe. Change subscriptions there.
    readonly_fields = [field.name for field in BillingAccount._meta.fields]

    def has_add_permission(self, request):
        return False
