import json
from unittest.mock import patch

import sentry_sdk
from django.test import TestCase
from rest_framework.test import APIClient
from sentry_sdk.transport import Transport

from accounts.models import User
from contracts.views import ContractViewSet
from core.telemetry import init_sentry


class StubTransport(Transport):
    def __init__(self):
        super().__init__()
        self.events = []

    def capture_envelope(self, envelope):
        event = envelope.get_event()

        if event:
            self.events.append(event)


def explode(view):
    file_row = "local-patient-name"
    raise RuntimeError("boom")


class SentryTests(TestCase):
    def test_an_error_report_carries_no_content(self):
        transport = StubTransport()
        init_sentry("https://key@example.invalid/1", "test", transport=transport)
        self.addCleanup(sentry_sdk.get_global_scope().set_client, None)
        user = User.objects.create_user(
            username="ann", email="ann@example.com", password="password"
        )
        client = APIClient(raise_request_exception=False)
        client.force_authenticate(user)
        client.cookies["sessionid"] = "secret-cookie"

        with patch.object(ContractViewSet, "_require_tenant", explode):
            response = client.post(
                "/api/contracts/import-preview/?search=secret-query",
                {"note": "secret-body"},
                HTTP_X_SESSION_TOKEN="secret-session",
                HTTP_X_PORTAL_TOKEN="secret-portal",
            )

        self.assertEqual(response.status_code, 500)
        self.assertTrue(transport.events)
        sent = json.dumps(transport.events, default=str)
        self.assertIn("boom", sent)

        for secret in (
            "secret-cookie",
            "secret-query",
            "secret-body",
            "secret-session",
            "secret-portal",
            "ann@example.com",
        ):
            self.assertNotIn(secret, sent)

        for event in transport.events:
            for exception in event.get("exception", {}).get("values", []):
                for frame in exception["stacktrace"]["frames"]:
                    self.assertFalse(frame.get("vars"))
