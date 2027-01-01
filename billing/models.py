from django.db import models

# Stripe statuses that keep the paid plan. past_due is still being retried.
LIVE_STATUSES = frozenset({"active", "trialing", "past_due"})


class BillingAccount(models.Model):
    """A workspace's Stripe customer, and a copy of its subscription."""

    tenant = models.OneToOneField(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="billing"
    )
    customer_id = models.CharField(max_length=255, unique=True)
    subscription_id = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=40, blank=True)
    seats = models.PositiveIntegerField(default=0)
    current_period_end = models.DateTimeField(null=True, blank=True)
    cancels_at_period_end = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_live(self) -> bool:
        return self.status in LIVE_STATUSES

    def __str__(self):
        return f"{self.tenant} - {self.status or 'no subscription'}"
