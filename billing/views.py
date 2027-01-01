import logging

import stripe
from django.conf import settings
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import plan
from billing import services
from billing.models import BillingAccount

logger = logging.getLogger(__name__)


class BillingBase(APIView):
    permission_classes = [IsAuthenticated]

    def tenant(self, request):
        tenant = request.tenant

        if not tenant or not request.user.has_perm("accounts.manage_billing", tenant):
            raise PermissionDenied("Only workspace owners and admins manage billing.")

        return tenant

    def with_stripe(self, work):
        if not services.is_enabled():
            raise ValidationError({"detail": "Billing is not set up."})

        try:
            return Response(work())
        except services.BillingError as exc:
            raise ValidationError({"detail": str(exc)})
        except stripe.StripeError:
            logger.exception("Stripe request failed")
            return Response(
                {"detail": "The payment provider did not respond. Try again."},
                status=502,
            )


class BillingView(BillingBase):
    def get(self, request):
        tenant = self.tenant(request)
        account = BillingAccount.objects.filter(tenant=tenant).first()

        return Response(
            {
                "enabled": services.is_enabled(),
                "plan": tenant.account_type,
                "state": plan.state(tenant),
                "trial_ends_at": tenant.trial_ends_at,
                "intended_plan": tenant.intended_plan,
                "seats_used": services.seat_count(tenant),
                "seat_limit": plan.seat_limit(tenant),
                "status": account.status if account else "",
                "has_billing_account": account is not None,
                "current_period_end": account.current_period_end if account else None,
                "cancels_at_period_end": bool(
                    account and account.cancels_at_period_end
                ),
            }
        )


class PlansView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"trial_days": plan.TRIAL_DAYS, "plans": services.plans()})


class CheckoutView(BillingBase):
    def post(self, request):
        tenant = self.tenant(request)
        choice = str(request.data.get("plan") or "")
        return self.with_stripe(
            lambda: {"url": services.checkout_url(tenant, request.user.email, choice)}
        )


class ChangePlanView(BillingBase):
    def post(self, request):
        tenant = self.tenant(request)
        choice = str(request.data.get("plan") or "")

        def change():
            services.change_plan(tenant, choice)
            return {"plan": choice}

        return self.with_stripe(change)


class PortalView(BillingBase):
    def post(self, request):
        tenant = self.tenant(request)
        return self.with_stripe(lambda: {"url": services.portal_url(tenant)})


@csrf_exempt
@require_POST
def stripe_webhook(request):
    """Signed by Stripe, which is the only authentication."""
    if not settings.STRIPE_WEBHOOK_SECRET:
        return HttpResponse(status=404)

    try:
        event = stripe.Webhook.construct_event(
            request.body,
            request.headers.get("Stripe-Signature", ""),
            settings.STRIPE_WEBHOOK_SECRET,
        )
    except (ValueError, stripe.SignatureVerificationError):
        return HttpResponse(status=400)

    kind = event["type"]
    obj = event["data"]["object"]

    # A failure here returns 500, and Stripe delivers the event again.
    if kind.startswith("customer.subscription."):
        services.refresh_subscription(obj["id"])
    elif kind == "checkout.session.completed" and obj["mode"] == "subscription":
        services.refresh_subscription(obj["subscription"])
        account = BillingAccount.objects.filter(customer_id=obj["customer"]).first()
        # Someone may have joined while the checkout page was open.
        if account:
            services.sync_seats(account.tenant_id)

    return HttpResponse(status=200)
