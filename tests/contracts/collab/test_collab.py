import asyncio
import base64
import uuid
from datetime import timedelta

from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator
from django.core import mail
from django.core.cache import cache
from django.test import TransactionTestCase
from django.utils import timezone
from pycrdt import Doc, Map, Text

from contracts.models import (
    CollabDocument,
    CollabSession,
    Contract,
    ContractField,
)
from core.asgi import application
from tests.contracts.view.test_reviews import ReviewTestCase

ORIGIN = [(b"origin", b"http://localhost")]


class Editor:
    """What the browser does: hold the documents and send what it changes."""

    def __init__(self, socket):
        self.socket = socket
        self.docs = {}

    async def receive(self, kind, timeout=3):
        while True:
            message = await self.socket.receive_json_from(timeout=timeout)

            if message["type"] == "init":
                for name, data in message["docs"].items():
                    self.docs[name] = Doc()
                    self.docs[name].apply_update(base64.b64decode(data))

            if message["type"] == "update":
                self.docs[message["doc"]].apply_update(
                    base64.b64decode(message["data"])
                )

            if message["type"] == kind:
                return message

    def map(self, group, channel="shared"):
        return self.docs[channel].get(group, type=Map)

    async def edit(self, change, channel="shared"):
        doc = self.docs[channel]
        seen = doc.get_state()
        change(self)
        await self.socket.send_json_to(
            {
                "type": "update",
                "doc": channel,
                "data": base64.b64encode(doc.get_update(seen)).decode(),
            }
        )

    async def closed(self):
        while True:
            message = await self.socket.receive_output(timeout=3)

            if message["type"] == "websocket.close":
                return message["code"]


def rename(field, name):
    def change(editor):
        text = editor.map("fields")[str(field.id)]["name"]
        text.clear()
        text += name

    return change


async def until(check, seconds=4):
    for _ in range(int(seconds / 0.05)):
        if await database_sync_to_async(check)():
            return
        await asyncio.sleep(0.05)

    raise AssertionError("Timed out")


class CollabTests(TransactionTestCase):
    # The review fixtures and helpers, on real transactions.
    setUp = ReviewTestCase.setUp
    open_review = ReviewTestCase.open_review
    invite = ReviewTestCase.invite
    code = ReviewTestCase.code
    join = ReviewTestCase.join
    start = ReviewTestCase.start

    def tearDown(self):
        cache.clear()
        mail.outbox = []

    async def http(self, client, method, path, data=None):
        call = getattr(client, method)

        return await database_sync_to_async(call)(path, data, format="json")

    async def connect(self, ticket):
        socket = WebsocketCommunicator(application, "/ws/collab/", headers=ORIGIN)
        connected, _ = await socket.connect()
        self.assertTrue(connected)
        await socket.send_json_to({"type": "auth", "ticket": ticket})

        return Editor(socket)

    async def team_editor(self):
        response = await self.http(self.team, "post", f"{self.url}/collab-ticket/")
        self.assertEqual(response.status_code, 200, response.data)
        editor = await self.connect(response.data["ticket"])
        await editor.receive("init")

        return editor

    async def client_editor(self, client):
        response = await self.http(client, "post", f"{self.portal}/collab-ticket/")
        self.assertEqual(response.status_code, 200, response.data)
        editor = await self.connect(response.data["ticket"])
        await editor.receive("init")

        return editor

    async def live(self):
        client = await database_sync_to_async(self.start)()
        team = await self.team_editor()
        response = await self.http(self.team, "post", f"{self.url}/live-session/")
        self.assertEqual(response.status_code, 201, response.data)

        return client, team, await self.client_editor(client)

    def reload(self, item):
        item.refresh_from_db()
        return item

    async def test_two_teammates_see_each_other_and_rows_follow(self):
        first, second = await self.team_editor(), await self.team_editor()

        await first.edit(rename(self.claim, "claim_reference"))
        await second.receive("update")
        self.assertEqual(
            str(second.map("fields")[str(self.claim.id)]["name"]), "claim_reference"
        )
        await until(lambda: self.reload(self.claim).name == "claim_reference")

        claim = await database_sync_to_async(self.reload)(self.claim)
        self.assertEqual(claim.technical_note, "SECRET-TECH")
        self.assertEqual(claim.lineage_id, self.claim.lineage_id)
        self.assertEqual(claim.validation_rules, {"pattern": "C[0-9]+"})

    async def test_added_and_restored_fields_keep_their_settings(self):
        editor = await self.team_editor()
        new_id = str(uuid.uuid4())
        removed = str(self.claim.id)

        def add(e):
            e.map("fields")[new_id] = Map(
                {
                    "record": str(self.record.id),
                    "order": 2,
                    "name": Text("note"),
                    "field_type": "string",
                }
            )

        await editor.edit(add)
        await until(lambda: ContractField.objects.filter(pk=new_id).exists())

        kept = {}

        def remove(e):
            kept.update(e.map("fields")[removed].to_py())
            del e.map("fields")[removed]

        await editor.edit(remove)
        await until(lambda: not ContractField.objects.filter(pk=removed).exists())

        def restore(e):
            values = dict(kept)

            for key in ("name", "target_name", "business_note"):
                values[key] = Text(values[key])

            e.map("fields")[removed] = Map(values)

        await editor.edit(restore)
        await until(lambda: ContractField.objects.filter(pk=removed).exists())

        field = await database_sync_to_async(ContractField.objects.get)(pk=removed)
        self.assertEqual(field.technical_note, "SECRET-TECH")
        self.assertEqual(field.lineage_id, self.claim.lineage_id)

    async def test_a_field_moved_to_another_record_is_still_saved(self):
        editor = await self.team_editor()
        other = str(uuid.uuid4())

        def move(e):
            e.map("records")[other] = Map(
                {"name": Text("Second"), "order": 1, "description": Text("")}
            )
            e.map("fields")[str(self.claim.id)]["record"] = other

        await editor.edit(move)
        await until(
            lambda: str(ContractField.objects.get(pk=self.claim.id).record_id) == other
        )

        field = await database_sync_to_async(ContractField.objects.get)(
            pk=self.claim.id
        )
        self.assertEqual(field.technical_note, "SECRET-TECH")
        self.assertEqual(field.lineage_id, self.claim.lineage_id)

    async def test_the_client_never_receives_team_settings(self):
        client, team, guest = await self.live()

        self.assertEqual(list(guest.docs), ["shared"])
        state = guest.docs["shared"].get_update()

        for secret in (b"SECRET", b"financial"):
            self.assertNotIn(secret, state)

        def note(e):
            text = e.map("fields", "internal")[str(self.amount.id)]["technical_note"]
            text += "SECRET-NEW"

        await team.edit(note, "internal")
        await team.edit(rename(self.amount, "total"))
        message = await guest.receive("update")
        self.assertEqual(message["doc"], "shared")
        self.assertEqual(str(guest.map("fields")[str(self.amount.id)]["name"]), "total")

    async def test_client_edits_reach_the_draft(self):
        _, team, guest = await self.live()

        await guest.edit(rename(self.amount, "claim_total"))
        await team.receive("update")
        await until(lambda: self.reload(self.amount).name == "claim_total")

    async def test_client_cannot_write_what_only_the_team_may(self):
        client, _, _ = await self.live()

        def title(e):
            text = e.map("meta")["title"]
            text += " hacked"

        def pattern(e):
            e.map("fields")[str(self.claim.id)]["validation_rules"] = {
                "pattern": "(a+)+$"
            }

        def filename(e):
            text = e.map("meta")["filename_pattern"]
            text += "x"

        def unknown(e):
            e.map("fields")[str(self.claim.id)]["technical_note"] = "injected"

        for change in (title, pattern, filename, unknown):
            guest = await self.client_editor(client)
            await guest.edit(change)
            await guest.receive("rejected")
            await guest.closed()

        guest = await self.client_editor(client)
        await guest.socket.send_json_to(
            {"type": "update", "doc": "internal", "data": ""}
        )
        await guest.receive("rejected")

        contract = await database_sync_to_async(self.reload)(self.contract)
        claim = await database_sync_to_async(self.reload)(self.claim)
        self.assertEqual(contract.title, "Claims")
        self.assertEqual(contract.filename_pattern, "")
        self.assertEqual(claim.validation_rules, {"pattern": "C[0-9]+"})

    async def test_tickets_are_single_use_and_origin_is_checked(self):
        response = await self.http(self.team, "post", f"{self.url}/collab-ticket/")
        ticket = response.data["ticket"]
        await (await self.connect(ticket)).receive("init")

        again = await self.connect(ticket)
        self.assertEqual(await again.closed(), 4001)

        made_up = await self.connect("nonsense")
        self.assertEqual(await made_up.closed(), 4001)

        elsewhere = WebsocketCommunicator(
            application, "/ws/collab/", headers=[(b"origin", b"https://evil.test")]
        )
        connected, _ = await elsewhere.connect()
        self.assertFalse(connected)

    async def test_a_client_can_only_join_a_running_session(self):
        client = await database_sync_to_async(self.start)()
        response = await self.http(client, "post", f"{self.portal}/collab-ticket/")
        self.assertEqual(response.status_code, 403)

        await self.team_editor()
        await self.http(self.team, "post", f"{self.url}/live-session/")
        guest = await self.client_editor(client)

        response = await self.http(self.team, "delete", f"{self.url}/live-session/")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data["active"])
        await guest.receive("closed")
        self.assertEqual(await guest.closed(), 4001)

        response = await self.http(client, "post", f"{self.portal}/collab-ticket/")
        self.assertEqual(response.status_code, 403)

    async def test_session_ends_when_the_team_has_left(self):
        client, _, guest = await self.live()
        await database_sync_to_async(CollabSession.objects.update)(
            team_seen_at=timezone.now() - timedelta(minutes=5)
        )

        await guest.edit(rename(self.amount, "late"))
        await guest.receive("rejected")

        response = await self.http(client, "get", f"{self.portal}/")
        self.assertFalse(response.data["live"])

    async def test_revoked_participant_is_disconnected(self):
        _, _, guest = await self.live()
        response = await self.http(self.team, "get", f"{self.url}/review/")
        participant = response.data["review"]["participants"][0]["id"]

        await self.http(
            self.team, "delete", f"{self.url}/review/participants/{participant}/"
        )

        self.assertEqual(await guest.closed(), 4001)

    async def test_removed_member_is_disconnected(self):
        editor = await self.team_editor()

        await database_sync_to_async(
            lambda: self.tenant.memberships.get(user=self.owner).delete()
        )()

        self.assertEqual(await editor.closed(), 4001)

    async def test_history_names_the_author_and_can_undo_one_change(self):
        _, team, guest = await self.live()
        await guest.edit(rename(self.amount, "claim_total"))
        await team.receive("update")
        await team.edit(rename(self.claim, "reference"))
        await until(lambda: self.reload(self.claim).name == "reference")

        response = await self.http(self.team, "get", f"{self.url}/live-session/")
        changes = {item["new_value"]: item for item in response.data["changes"]}
        self.assertTrue(changes["claim_total"]["from_client"])
        self.assertEqual(changes["reference"]["author"], self.owner.name)

        response = await self.http(
            self.team,
            "post",
            f"{self.url}/live-session/revert/",
            {"key": changes["claim_total"]["key"]},
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(len(response.data["changes"]), 1)

        amount = await database_sync_to_async(self.reload)(self.amount)
        self.assertEqual(amount.name, "amount")
        await guest.receive("update")
        await guest.receive("update")
        self.assertEqual(
            str(guest.map("fields")[str(self.amount.id)]["name"]), "amount"
        )

    async def test_publishing_includes_pending_edits_and_ends_editing(self):
        editor = await self.team_editor()
        await editor.edit(rename(self.amount, "total"))
        await until(
            lambda: CollabDocument.objects.filter(dirty=True).exists()
            or self.reload(self.amount).name == "total"
        )

        response = await self.http(self.team, "post", f"{self.url}/publish/")

        self.assertEqual(response.status_code, 200, response.data)
        names = [item["name"] for item in response.data["records"][0]["fields"]]
        self.assertEqual(names, ["claim_id", "total"])
        await editor.receive("closed")
        self.assertFalse(await database_sync_to_async(CollabDocument.objects.exists)())

    async def test_a_save_from_before_the_shared_edits_is_refused(self):
        response = await self.http(self.team, "get", f"{self.url}/")
        stale = response.data
        editor = await self.team_editor()
        await editor.edit(rename(self.amount, "total"))
        await until(lambda: self.reload(self.amount).name == "total")

        response = await self.http(self.team, "put", f"{self.url}/", stale)

        self.assertEqual(response.status_code, 409)
        contract = await database_sync_to_async(Contract.objects.get)(
            pk=self.contract.pk
        )
        self.assertGreater(contract.revision, 0)
