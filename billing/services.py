"""Per-seat subscriptions. Stripe holds the truth; we keep a copy."""

import logging
from datetime import datetime, timezone

import stripe
from django.conf import settings
from django.db import transaction

from accounts.models import Tenant
from billing.models import LIVE_STATUSES, BillingAccount

logger = logging.getLogger(__name__)


class BillingError(Exception):
    pass


def is_enabled() -> bool:
    return bool(settings.STRIPE_SECRET_KEY and settings.STRIPE_PRICE_ID)


def _key() -> str:
    return settings.STRIPE_SECRET_KEY


def _get(obj, key, default=None):
    # StripeObject is not a dict, so it has no .get().
    try:
        return obj[key]
    except KeyError:
        return default


def seat_count(tenant) -> int:
    return tenant.memberships.count()


def seat_limit(tenant) -> int | None:
    """How many members the workspace may have. None means no limit."""
    # With billing switched off there would be no way to lift a limit.
    if not is_enabled() or tenant.account_type != Tenant.AccountType.PERSONAL:
        return None

    return settings.FREE_SEAT_LIMIT


def _account_for(tenant, email: str) -> BillingAccount:
    account = BillingAccount.objects.filter(tenant=tenant).first()

    if account:
        return account

    customer = stripe.Customer.create(
        api_key=_key(),
        name=tenant.name,
        email=email,
        metadata={"tenant_id": str(tenant.id)},
        # Two clicks at once get the same customer.
        idempotency_key=f"customer-{tenant.id}",
    )
    account, _ = BillingAccount.objects.get_or_create(
        tenant=tenant, defaults={"customer_id": customer["id"]}
    )

    return account


def checkout_url(tenant, email: str) -> str:
    if tenant.account_type == Tenant.AccountType.DEMO:
        raise BillingError("Demo workspaces cannot subscribe.")

    account = _account_for(tenant, email)

    if account.is_live:
        raise BillingError("This workspace already has a subscription.")

    # An older checkout left open in another tab could otherwise be paid too.
    for session in stripe.checkout.Session.list(
        api_key=_key(), customer=account.customer_id, status="open"
    )["data"]:
        stripe.checkout.Session.expire(session["id"], api_key=_key())

    session = stripe.checkout.Session.create(
        api_key=_key(),
        mode="subscription",
        customer=account.customer_id,
        client_reference_id=str(tenant.id),
        line_items=[
            {"price": settings.STRIPE_PRICE_ID, "quantity": seat_count(tenant)}
        ],
        success_url=f"{settings.PORTAL_BASE_URL}/billing?checkout=success",
        cancel_url=f"{settings.PORTAL_BASE_URL}/billing",
    )

    return session["url"]


def portal_url(tenant) -> str:
    account = BillingAccount.objects.filter(tenant=tenant).first()

    if not account:
        raise BillingError("This workspace has no billing account yet.")

    session = stripe.billing_portal.Session.create(
        api_key=_key(),
        customer=account.customer_id,
        return_url=f"{settings.PORTAL_BASE_URL}/billing",
    )

    return session["url"]


@transaction.atomic
def refresh_subscription(subscription_id: str) -> None:
    """Copies a subscription from Stripe and sets the workspace's plan.

    Always fetched rather than read from the webhook, so that events arriving
    late or out of order cannot bring back an old state.
    """
    subscription = stripe.Subscription.retrieve(subscription_id, api_key=_key())
    account = (
        BillingAccount.objects.select_for_update()
        .filter(customer_id=subscription["customer"])
        .first()
    )

    if not account:
        logger.warning("Subscription %s has no billing account", subscription_id)
        return

    status = subscription["status"]

    if account.subscription_id not in ("", subscription_id) and account.is_live:
        if status in LIVE_STATUSES:
            logger.error(
                "Workspace %s has two live subscriptions: %s and %s",
                account.tenant_id,
                account.subscription_id,
                subscription_id,
            )
        return

    item = subscription["items"]["data"][0]
    period_end = _get(item, "current_period_end")

    account.subscription_id = subscription_id
    account.status = status
    account.seats = item["quantity"]
    account.current_period_end = (
        datetime.fromtimestamp(period_end, tz=timezone.utc) if period_end else None
    )
    account.cancels_at_period_end = bool(
        _get(subscription, "cancel_at_period_end") or _get(subscription, "cancel_at")
    )
    account.save()

    tenant = account.tenant

    if tenant.account_type != Tenant.AccountType.DEMO:
        tenant.account_type = (
            Tenant.AccountType.ENTERPRISE
            if account.is_live
            else Tenant.AccountType.PERSONAL
        )
        tenant.save(update_fields=["account_type"])


def sync_seats(tenant_id) -> None:
    """Makes the subscription quantity match the number of members."""
    account = (
        BillingAccount.objects.select_related("tenant")
        .filter(tenant_id=tenant_id)
        .first()
    )

    if not is_enabled() or not account or not account.is_live:
        return

    seats = max(seat_count(account.tenant), 1)
    subscription = stripe.Subscription.retrieve(
        account.subscription_id, api_key=_key()
    )
    item = subscription["items"]["data"][0]

    if item["quantity"] != seats:
        stripe.Subscription.modify(
            account.subscription_id,
            api_key=_key(),
            items=[{"id": item["id"], "quantity": seats}],
            proration_behavior="create_prorations",
        )

    BillingAccount.objects.filter(pk=account.pk).update(seats=seats)
