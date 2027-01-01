import hashlib
import hmac
import json
import time
from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Tenant, TenantMembership, User
from accounts import plan
from billing.models import BillingAccount

SECRET = "whsec_test"


def make_user(email):
    return User.objects.create_user(
        username=email, email=email, password="Zq9!longpass"
    )


def subscription(status="active", quantity=1, sub_id="sub_1", price="price_team"):
    return {
        "id": sub_id,
        "customer": "cus_1",
        "status": status,
        "cancel_at_period_end": False,
        "items": {
            "data": [
                {
                    "id": "si_1",
                    "quantity": quantity,
                    "current_period_end": 1900000000,
                    "price": {"id": price},
                }
            ]
        },
    }


@override_settings(
    STRIPE_SECRET_KEY="sk_test",
    STRIPE_PERSONAL_PRICE_ID="price_solo",
    STRIPE_TEAM_PRICE_ID="price_team",
    STRIPE_WEBHOOK_SECRET=SECRET,
    CELERY_TASK_ALWAYS_EAGER=True,
)
class BillingTests(TestCase):
    def setUp(self):
        self.tenant = Tenant.objects.create(name="Acme")
        self.owner = make_user("owner@example.com")
        TenantMembership.objects.create(
            tenant=self.tenant, user=self.owner, role=TenantMembership.Role.OWNER
        )
        self.client = APIClient()
        self.client.force_login(self.owner)

    def send_event(self, kind, obj, secret=SECRET):
        body = json.dumps(
            {"id": "evt_1", "object": "event", "type": kind, "data": {"object": obj}}
        )
        now = int(time.time())
        signature = hmac.new(
            secret.encode(), f"{now}.{body}".encode(), hashlib.sha256
        ).hexdigest()

        return APIClient().post(
            "/api/billing/webhook/",
            body,
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=f"t={now},v1={signature}",
        )

    def account(self, **fields):
        return BillingAccount.objects.create(
            tenant=self.tenant, customer_id="cus_1", **fields
        )

    def plan(self):
        self.tenant.refresh_from_db()
        return self.tenant.account_type

    def add_member(self, email):
        make_user(email)
        return self.client.post(
            "/api/accounts/tenant/members/", {"email": email}, format="json"
        )

    def test_subscription_events_set_and_remove_the_paid_plan(self):
        self.account()

        with mock.patch("stripe.Subscription.retrieve", return_value=subscription()):
            response = self.send_event("customer.subscription.created", {"id": "sub_1"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.plan(), Tenant.AccountType.ENTERPRISE)

        with mock.patch(
            "stripe.Subscription.retrieve", return_value=subscription("canceled")
        ):
            self.send_event("customer.subscription.deleted", {"id": "sub_1"})

        self.assertEqual(self.plan(), Tenant.AccountType.PERSONAL)

    def test_an_old_subscription_cannot_end_the_current_one(self):
        self.account(subscription_id="sub_2", status="active")

        with mock.patch(
            "stripe.Subscription.retrieve", return_value=subscription("canceled")
        ):
            self.send_event("customer.subscription.deleted", {"id": "sub_1"})

        self.assertEqual(BillingAccount.objects.get().status, "active")

    def test_unsigned_events_are_refused(self):
        response = self.send_event(
            "customer.subscription.created", {"id": "sub_1"}, secret="wrong"
        )

        self.assertEqual(response.status_code, 400)

    def test_free_plan_is_limited_to_its_seats(self):
        response = self.add_member("two@example.com")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.tenant.memberships.count(), 1)

    def test_paid_plan_bills_each_new_member(self):
        self.tenant.account_type = Tenant.AccountType.ENTERPRISE
        self.tenant.save()
        self.account(subscription_id="sub_1", status="active")

        with mock.patch(
            "stripe.Subscription.retrieve", return_value=subscription()
        ), mock.patch("stripe.Subscription.modify") as modify:
            with self.captureOnCommitCallbacks(execute=True):
                response = self.add_member("two@example.com")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(modify.call_args.kwargs["items"][0]["quantity"], 2)

    def test_checkout_charges_for_current_members(self):
        with mock.patch(
            "stripe.Customer.create", return_value={"id": "cus_1"}
        ), mock.patch(
            "stripe.checkout.Session.list", return_value={"data": []}
        ), mock.patch(
            "stripe.checkout.Session.create", return_value={"url": "https://pay"}
        ) as create:
            response = self.client.post(
                "/api/billing/checkout/", {"plan": "team"}, format="json"
            )

        self.assertEqual(response.json(), {"url": "https://pay"})
        self.assertEqual(create.call_args.kwargs["line_items"][0]["quantity"], 1)

    def test_the_price_decides_the_plan(self):
        self.account()

        with mock.patch(
            "stripe.Subscription.retrieve",
            return_value=subscription(price="price_solo"),
        ):
            self.send_event("customer.subscription.created", {"id": "sub_1"})

        self.assertEqual(self.plan(), Tenant.AccountType.PERSONAL)
        self.assertEqual(plan.state(Tenant.objects.get()), plan.SUBSCRIBED)

    def test_personal_is_refused_for_more_than_one_person(self):
        TenantMembership.objects.create(
            tenant=self.tenant, user=make_user("two@example.com")
        )

        response = self.client.post(
            "/api/billing/checkout/", {"plan": "personal"}, format="json"
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("one person", response.json()["detail"])

    def test_changing_plan_swaps_the_price(self):
        self.account(subscription_id="sub_1", status="active")

        with mock.patch(
            "stripe.Subscription.retrieve",
            return_value=subscription(price="price_solo"),
        ), mock.patch("stripe.Subscription.modify") as modify:
            response = self.client.post(
                "/api/billing/change-plan/", {"plan": "team"}, format="json"
            )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(modify.call_args.kwargs["items"][0]["price"], "price_team")

    def test_editors_cannot_manage_billing(self):
        TenantMembership.objects.filter(user=self.owner).update(
            role=TenantMembership.Role.EDITOR
        )

        self.assertEqual(self.client.get("/api/billing/").status_code, 403)

    def test_no_seat_limit_while_billing_is_off(self):
        with override_settings(STRIPE_SECRET_KEY=""):
            self.assertIsNone(plan.seat_limit(self.tenant))


class AdminFlagTests(TestCase):
    def test_saving_in_admin_keeps_features_following_the_plan(self):
        from accounts.admin.tenant import TenantAdminForm
        from accounts.features import resolve_features

        tenant = Tenant.objects.create(name="Acme")
        shown = [key for key, on in resolve_features(tenant).items() if on]
        form = TenantAdminForm(
            instance=tenant,
            data={
                "name": "Acme",
                "slug": tenant.slug,
                "account_type": "personal",
                "auth_policy": "standard",
                "allowed_email_domains": "[]",
                "branding": "{}",
                "feature_flags": "{}",
                "enabled_flags": shown,
            },
        )
        form.is_valid()

        self.assertEqual(form.save().feature_flags, {})
