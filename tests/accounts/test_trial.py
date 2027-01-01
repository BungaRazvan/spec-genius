"""The trial, what ends with it, the welcome step and invitations."""

import re
from datetime import timedelta
from urllib.parse import unquote

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts import plan
from accounts.models import Tenant, TenantInvite, TenantMembership, User
from billing.models import BillingAccount
from contracts.collab import access
from contracts.models import Contract, Party, Review
from contracts.services.file_validation.limits import max_upload_bytes

BILLING_ON = dict(
    STRIPE_SECRET_KEY="sk_test_x",
    STRIPE_PERSONAL_PRICE_ID="price_solo",
    STRIPE_TEAM_PRICE_ID="price_team",
    CELERY_TASK_ALWAYS_EAGER=True,
)
PASSWORD = "Zq9!longpass"


def make_user(email):
    return User.objects.create_user(username=email, email=email, password=PASSWORD)


def workspace(days, role=TenantMembership.Role.OWNER, **fields):
    tenant = Tenant.objects.create(
        name="Acme", trial_ends_at=timezone.now() + timedelta(days=days), **fields
    )
    user = make_user(f"{tenant.slug}@example.com")
    TenantMembership.objects.create(tenant=tenant, user=user, role=role)
    client = APIClient()
    client.force_login(user)

    return tenant, user, client


@override_settings(**BILLING_ON)
class PlanStateTests(TestCase):
    def test_states(self):
        running, _, _ = workspace(days=3)
        over, _, _ = workspace(days=-1)
        free = Tenant.objects.create(name="Granted")

        self.assertEqual(plan.state(running), plan.TRIALING)
        self.assertEqual(plan.state(over), plan.LOCKED)
        self.assertEqual(plan.state(free), plan.UNRESTRICTED)

        BillingAccount.objects.create(tenant=over, customer_id="c", status="active")
        self.assertEqual(plan.state(Tenant.objects.get(pk=over.pk)), plan.SUBSCRIBED)

    def test_a_trial_has_team_features_and_solo_limits(self):
        tenant, _, client = workspace(days=3)

        features = client.get("/api/accounts/me/").json()["active_features"]

        self.assertTrue(features["teams"])
        self.assertTrue(features["version_diffs"])
        self.assertEqual(plan.seat_limit(tenant), 5)
        self.assertEqual(max_upload_bytes(tenant), 500 * 1024 * 1024)

    def test_only_the_first_workspace_gets_a_trial(self):
        user = make_user("new@example.com")
        client = APIClient()
        client.force_login(user)

        for name in ("First", "Second"):
            client.post("/api/accounts/workspaces/", {"name": name}, format="json")

        self.assertEqual(
            plan.state(Tenant.objects.get(name="First")), plan.TRIALING
        )
        self.assertEqual(plan.state(Tenant.objects.get(name="Second")), plan.LOCKED)

    @override_settings(STRIPE_SECRET_KEY="")
    def test_nothing_is_locked_while_billing_is_off(self):
        tenant, _, _ = workspace(days=-1)

        self.assertTrue(plan.is_writable(tenant))


@override_settings(**BILLING_ON)
class ReadOnlyTests(TestCase):
    def setUp(self):
        cache.clear()
        self.tenant, self.owner, self.client = workspace(
            days=3, account_type=Tenant.AccountType.ENTERPRISE
        )
        party = Party.objects.create(
            tenant=self.tenant, name="Globex", created_by=self.owner
        )
        self.party = party
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            party=party,
            title="Orders",
            domain="sales",
            direction="ingest",
            version="1",
            format="csv",
            encoding="utf-8",
            delivery_method="api",
            created_by=self.owner,
        )
        self.review = Review.objects.create(
            contract=self.contract, created_by=self.owner
        )
        self.other = TenantMembership.objects.create(
            tenant=self.tenant, user=make_user("other@example.com")
        )
        self.end_trial()

    def end_trial(self):
        self.tenant.trial_ends_at = timezone.now() - timedelta(days=1)
        self.tenant.save(update_fields=["trial_ends_at"])

    def test_everything_that_writes_is_refused(self):
        contract = f"/api/contracts/{self.contract.pk}/"
        party = f"/api/contracts/parties/{self.party.pk}/"
        # A body that would be accepted, so the refusal is not just validation.
        copy = {
            **self.client.get(contract).json(),
            "title": "New",
            "slug": "new",
            "records": [],
        }
        new_party = {"name": "New", "party_type": Party.PartyType.values[0]}
        calls = [
            ("post", "/api/contracts/", copy),
            ("patch", contract, {"title": "Changed"}),
            ("delete", contract, None),
            ("post", f"{contract}clone/", {}),
            ("post", f"{contract}new-version/", {"version": "2"}),
            ("post", f"{contract}publish/", {}),
            ("post", f"{contract}validate-file/", {"filename": "a.csv"}),
            ("post", f"{contract}sample/", {}),
            ("post", "/api/contracts/import-preview/", {}),
            ("post", "/api/contracts/parties/", new_party),
            ("patch", party, {"name": "Changed"}),
            ("delete", party, None),
            ("post", f"{contract}comments/", {"body": "Hello"}),
            ("post", f"{contract}review/invites/", {"email": "c@example.com"}),
            ("post", f"{contract}review/approval/", {}),
            ("post", f"{contract}live-session/", {}),
            ("delete", f"{contract}review/", None),
            ("post", f"{contract}collab-ticket/", {}),
            ("post", "/api/accounts/teams/", {"name": "New"}),
            ("patch", "/api/accounts/tenant/settings/", {"name": "Changed"}),
            ("post", "/api/accounts/tenant/members/", {"email": "n@example.com"}),
            (
                "patch",
                f"/api/accounts/tenant/members/{self.other.pk}/",
                {"role": "admin"},
            ),
        ]

        for method, url, body in calls:
            with self.subTest(f"{method} {url}"):
                response = getattr(self.client, method)(url, body, format="json")
                self.assertEqual(response.status_code, 403, response.content[:200])

        self.assertFalse(access.team_can_edit(self.owner, self.contract))

    def test_reading_still_works(self):
        for url in (
            "/api/contracts/",
            f"/api/contracts/{self.contract.pk}/",
            f"/api/contracts/{self.contract.pk}/comments/",
            f"/api/contracts/{self.contract.pk}/review/",
            "/api/contracts/parties/",
            "/api/billing/",
        ):
            with self.subTest(url):
                self.assertEqual(self.client.get(url).status_code, 200)

        permissions = self.client.get("/api/accounts/me/").json()["active_permissions"]
        self.assertIn("contracts.view_contract", permissions)
        self.assertIn("accounts.manage_billing", permissions)
        self.assertNotIn("contracts.create_contract", permissions)

    def test_members_can_still_be_removed(self):
        response = self.client.delete(
            f"/api/accounts/tenant/members/{self.other.pk}/"
        )

        self.assertEqual(response.status_code, 204)


@override_settings(**BILLING_ON)
class SetupAndInviteTests(TestCase):
    def setUp(self):
        cache.clear()
        self.tenant, self.owner, self.client = workspace(days=3)

    def invite(self, email):
        return self.client.post(
            "/api/accounts/tenant/members/",
            {"email": email, "role": "viewer"},
            format="json",
        )

    def sign_up(self, email):
        return APIClient().post(
            "/api/auth/app/v1/auth/signup",
            {"email": email, "password": PASSWORD},
            format="json",
        )

    def test_the_welcome_step_is_recorded(self):
        me = self.client.get("/api/accounts/me/").json()
        self.assertTrue(me["active_tenant"]["needs_setup"])

        response = self.client.post(
            "/api/accounts/tenant/setup/",
            {"name": "Data team", "intended_plan": "team"},
            format="json",
        )

        self.assertFalse(response.json()["needs_setup"])
        self.assertEqual(response.json()["name"], "Data team")

    def test_an_invitation_is_taken_up_only_once_the_address_is_confirmed(self):
        self.assertEqual(self.invite("new@example.com").status_code, 201)
        self.assertIn("/login?mode=signup", mail.outbox[-1].body)

        self.sign_up("new@example.com")

        user = User.objects.get(email="new@example.com")
        # No workspace of their own, and no access before confirming.
        self.assertEqual(user.memberships.count(), 0)

        key = unquote(
            re.search(r"/auth/verify-email/(\S+)", mail.outbox[-1].body)[1]
        )
        APIClient().post(
            "/api/auth/app/v1/auth/email/verify", {"key": key}, format="json"
        )

        membership = user.memberships.get()
        self.assertEqual(membership.tenant, self.tenant)
        self.assertEqual(membership.role, "viewer")
        self.assertFalse(TenantInvite.objects.exists())

    def test_invitations_count_towards_the_trial_limit(self):
        for number in range(4):
            self.assertEqual(self.invite(f"{number}@example.com").status_code, 201)

        self.assertEqual(self.invite("5@example.com").status_code, 400)
        # Sending one again is not a new place.
        self.assertEqual(self.invite("0@example.com").status_code, 201)
