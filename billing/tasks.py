import stripe
from celery import shared_task

from billing import services
from billing.models import LIVE_STATUSES, BillingAccount


@shared_task(
    autoretry_for=(stripe.APIConnectionError, stripe.RateLimitError),
    retry_backoff=True,
    max_retries=5,
)
def sync_seats(tenant_id: str) -> None:
    services.sync_seats(tenant_id)


@shared_task
def reconcile_seats() -> None:
    """Catches any change that could not be queued or sent."""
    for tenant_id in BillingAccount.objects.filter(
        status__in=LIVE_STATUSES
    ).values_list("tenant_id", flat=True):
        sync_seats.delay(str(tenant_id))
