import re
from urllib.parse import unquote

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Tenant, TenantMembership, User

SIGNUP = "/api/auth/app/v1/auth/signup"


class SignupTests(TestCase):
    def setUp(self):
        # Rate limits on account emails are counted in the cache.
        cache.clear()

    def signup(self):
        # The same body the web app sends.
        return APIClient().post(
            SIGNUP,
            {"email": "ann@example.com", "password": "Zq9!longpass", "name": "Ann Lee"},
            format="json",
        )

    def test_signup_creates_a_workspace_and_waits_for_the_email(self):
        response = self.signup()

        self.assertEqual(response.status_code, 401, response.content)
        pending = [f for f in response.json()["data"]["flows"] if f.get("is_pending")]
        self.assertEqual(pending[0]["id"], "verify_email")
        membership = TenantMembership.objects.get(user__email="ann@example.com")
        self.assertEqual(membership.tenant.name, "Ann Lee's Workspace")
        self.assertIn("/auth/verify-email/", mail.outbox[0].body)

    def test_the_emailed_key_confirms_and_then_login_works(self):
        self.signup()
        # As the web app does: the router decodes the address before sending it.
        key = unquote(re.search(r"/auth/verify-email/(\S+)", mail.outbox[0].body)[1])
        login = {"email": "ann@example.com", "password": "Zq9!longpass"}
        url = "/api/auth/app/v1/auth/login"
        self.assertEqual(APIClient().post(url, login, format="json").status_code, 401)

        verified = APIClient().post(
            "/api/auth/app/v1/auth/email/verify", {"key": key}, format="json"
        )
        # 401 means confirmed, but this visitor still has to sign in.
        self.assertIn(verified.status_code, (200, 401), verified.content)

        self.assertEqual(APIClient().post(url, login, format="json").status_code, 200)

    def test_a_portal_guest_can_set_a_password(self):
        guest = User(email="guest@example.com")
        guest.set_unusable_password()
        guest.save()
        client = APIClient()
        client.post(
            "/api/auth/app/v1/auth/password/request",
            {"email": "guest@example.com"},
            format="json",
        )
        key = unquote(re.search(r"/auth/reset-password/(\S+)", mail.outbox[-1].body)[1])

        client.post(
            "/api/auth/app/v1/auth/password/reset",
            {"key": key, "password": "Zq9!longpass"},
            format="json",
        )

        guest.refresh_from_db()
        self.assertTrue(guest.check_password("Zq9!longpass"))


class PlanIsNotSelfServiceTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(
            username="owner", email="owner@example.com", password="Zq9!longpass"
        )
        self.tenant = Tenant.objects.create(name="Acme")
        TenantMembership.objects.create(
            tenant=self.tenant, user=user, role=TenantMembership.Role.OWNER
        )
        self.client = APIClient()
        self.client.force_login(user)

    def test_owner_cannot_switch_on_paid_features(self):
        response = self.client.patch(
            "/api/accounts/tenant/settings/",
            {"feature_flags": {"teams": True}, "account_type": "enterprise"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["features"]["teams"])
        self.tenant.refresh_from_db()
        self.assertEqual(self.tenant.feature_flags, {})
        self.assertEqual(self.tenant.account_type, Tenant.AccountType.PERSONAL)
