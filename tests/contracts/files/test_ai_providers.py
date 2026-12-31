import json
from unittest import mock

from django.core.cache import cache
from rest_framework.test import APIClient

from accounts.models import AIProvider, Tenant
from accounts.secret_box import seal
from contracts.services.ai.providers import AIError

from .test_sample_and_validation import FileTestCase

FIELDS = [
    ("full_name", "string", {}, {}),
    ("email", "string", {}, {}),
    ("reason", "string", {"max_length": 20}, {}),
    ("city", "string", {}, {"provider": "example", "value": "Leeds"}),
]
ASK = "contracts.services.ai.values.ask_for_json"
CHECK = "accounts.views.ai_provider.check_connection"
SECRET = "sk-test-1234567890abcd"


def answer(*values):
    keys = [f"f{i}" for i in range(len(values))]
    return {"rows": [dict(zip(keys, values))]}


class AITestCase(FileTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.contract = self.make_contract(records=())
        self.add_record(self.contract, "People", fields=FIELDS)

    def client_for(self, user, tenant=None):
        client = APIClient()
        client.force_login(user)
        client.credentials(HTTP_X_TENANT_SLUG=(tenant or self.tenant).slug)
        return client

    def configure(self, kind="anthropic"):
        return AIProvider.objects.create(
            tenant=self.tenant,
            kind=kind,
            model="claude-opus-5-6",
            sealed_key=seal(SECRET),
        )

    def sample(self, client, query="", method="post"):
        url = f"/api/contracts/{self.contract.id}/sample/?rows=3&seed=1{query}"
        return getattr(client, method)(url)


class FakerTests(AITestCase):
    def test_common_field_names_get_realistic_values(self):
        response = self.sample(self.client_for(self.make_user("e")), method="get")

        rows = response.content.decode().strip().split("\n")[1:]
        self.assertEqual(len(rows), 3)
        for row in rows:
            self.assertIn("@", row)
            self.assertIn("Leeds", row)
        self.assertEqual(len(set(rows)), 3)


class ProviderSettingsTests(AITestCase):
    url = "/api/accounts/tenant/ai-providers/"

    def put(self, client, data, kind="anthropic"):
        return client.put(f"{self.url}{kind}/", data, format="json")

    def test_admin_saves_a_key_that_is_encrypted_and_never_returned(self):
        client = self.client_for(self.make_user("a", "admin"))

        with mock.patch(CHECK):
            saved = self.put(client, {"model": "claude-opus-5-6", "api_key": SECRET})

        self.assertEqual(saved.status_code, 200, saved.content)
        stored = AIProvider.objects.get()
        self.assertNotIn(SECRET, stored.sealed_key)
        self.assertEqual(stored.key_hint, SECRET[-4:])
        self.assertNotIn(SECRET, saved.content.decode())
        self.assertNotIn(SECRET, client.get(self.url).content.decode())

    def test_model_can_change_without_retyping_the_key(self):
        self.configure()
        client = self.client_for(self.make_user("a", "owner"))

        with mock.patch(CHECK) as check:
            self.put(client, {"model": "claude-haiku-5-5"})

        check.assert_called_once_with("anthropic", "claude-haiku-5-5", SECRET)

    def test_a_key_the_provider_rejects_is_not_saved(self):
        client = self.client_for(self.make_user("a", "admin"))

        with mock.patch(CHECK, side_effect=AIError("The provider rejected it.")):
            response = self.put(client, {"model": "m", "api_key": "bad"})

        self.assertEqual(response.status_code, 400)
        self.assertFalse(AIProvider.objects.exists())

    def test_editors_and_personal_workspaces_cannot_manage_providers(self):
        editor = self.client_for(self.make_user("e", "editor"))
        self.assertEqual(editor.get(self.url).status_code, 403)

        self.tenant.account_type = Tenant.AccountType.PERSONAL
        self.tenant.save()
        owner = self.client_for(self.make_user("o", "owner"))
        self.assertEqual(owner.get(self.url).status_code, 403)

    def test_delete_removes_only_this_workspaces_provider(self):
        self.configure()
        other = Tenant.objects.create(
            name="Other", slug="other", account_type=Tenant.AccountType.ENTERPRISE
        )
        outsider = self.make_user("x", "owner", tenant=other)
        self.client_for(outsider, other).delete(f"{self.url}anthropic/")
        self.assertTrue(AIProvider.objects.exists())

        owner = self.client_for(self.make_user("o", "owner"))
        self.assertEqual(owner.delete(f"{self.url}anthropic/").status_code, 204)
        self.assertFalse(AIProvider.objects.exists())


class AIGenerationTests(AITestCase):
    VALUES = ("Ada Byron", "ada@example.com", "Water damage")

    def test_values_come_from_the_provider_and_are_cached_for_the_download(self):
        self.configure()
        client = self.client_for(self.make_user("e"))

        with mock.patch(ASK, return_value=answer(*self.VALUES)) as ask:
            first = self.sample(client, "&ai=anthropic")
            second = self.sample(client, "&ai=anthropic")

        self.assertEqual(first.status_code, 200, first.content)
        self.assertIn("Ada Byron,ada@example.com,Water damage,Leeds", first.content.decode())
        self.assertEqual(first.content, second.content)
        ask.assert_called_once()
        # The field pinned to its example value is not sent.
        sent = json.loads(ask.call_args.args[2])["fields"]
        self.assertEqual([f["name"] for f in sent], ["full_name", "email", "reason"])

    def test_values_that_break_a_rule_are_replaced(self):
        self.configure()
        client = self.client_for(self.make_user("e"))

        with mock.patch(ASK, return_value=answer("A", "a@example.com", "x" * 50)):
            response = self.sample(client, "&ai=anthropic")

        self.assertNotIn("x" * 50, response.content.decode())
        self.assertIn("reason", response["X-Sample-Warnings"])

    def test_requires_post_setup_and_plan(self):
        client = self.client_for(self.make_user("e"))

        with mock.patch(ASK) as ask:
            self.assertEqual(self.sample(client, "&ai=anthropic").status_code, 400)
            self.configure()
            got = self.sample(client, "&ai=anthropic", method="get")
            self.assertEqual(got.status_code, 400)

            self.tenant.account_type = Tenant.AccountType.PERSONAL
            self.tenant.save()
            self.assertEqual(self.sample(client, "&ai=anthropic").status_code, 403)

        ask.assert_not_called()

    def test_viewers_cannot_spend_the_workspaces_credit(self):
        self.configure()
        client = self.client_for(self.make_user("v", "viewer"))

        with mock.patch(ASK) as ask:
            self.assertEqual(self.sample(client, "&ai=anthropic").status_code, 403)

        ask.assert_not_called()

    def test_provider_failure_is_reported(self):
        self.configure()
        client = self.client_for(self.make_user("e"))

        with mock.patch(ASK, side_effect=AIError("Rate limit used up.")):
            response = self.sample(client, "&ai=anthropic")

        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["detail"], "Rate limit used up.")

    def test_options_list_the_configured_providers(self):
        self.configure()
        client = self.client_for(self.make_user("e"))
        url = f"/api/contracts/{self.contract.id}/sample-options/"

        self.assertEqual(client.get(url).json()["ai_providers"][0]["kind"], "anthropic")
