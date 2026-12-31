"""One editor's socket.

The first message must carry a ticket, so no secret is ever part of a URL.
"""

import asyncio
import base64
import binascii
import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone

from contracts.collab import access, store
from contracts.collab.broadcast import group_name
from contracts.collab.document import INTERNAL, SCHEMA, SHARED, Rejected
from contracts.models import CollabTicket, Contract

logger = logging.getLogger(__name__)

CLIENT = CollabTicket.Side.CLIENT
AUTH_SECONDS = 10
HEARTBEAT_SECONDS = 10
WRITE_BACK_SECONDS = 1.0
MAX_MESSAGE_BYTES = 2 * 1024 * 1024
MAX_PRESENCE_BYTES = 1000

UNAUTHORIZED = 4001
REFUSED = 4003

# Settings a client can see, so where they are may be told to one.
CLIENT_VISIBLE = {name for group in SCHEMA[SHARED].values() for name in group}


class CollabConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.user = None
        self.presence = {}
        self.write_back = None
        self.watch = None
        await self.accept()
        self.deadline = asyncio.create_task(self._expect_auth())

    async def disconnect(self, code):
        self.deadline.cancel()

        if self.user is None:
            return

        self.watch.cancel()
        await self.channel_layer.group_discard(self.group, self.channel_name)
        await self.channel_layer.group_send(
            self.group, {"type": "collab.leave", "peer": self.channel_name}
        )

        if self.write_back:
            self.write_back.cancel()

        await self._flush()

    async def _expect_auth(self):
        await asyncio.sleep(AUTH_SECONDS)

        if self.user is None:
            await self.close(code=UNAUTHORIZED)

    @classmethod
    async def decode_json(cls, text_data):
        if len(text_data) > MAX_MESSAGE_BYTES:
            return {}

        try:
            value = json.loads(text_data)
        except ValueError:
            return {}

        return value if isinstance(value, dict) else {}

    async def receive_json(self, content, **kwargs):
        kind = content.get("type")

        if self.user is None:
            if kind == "auth":
                await self._join(content.get("ticket"))
            else:
                await self.close(code=UNAUTHORIZED)
        elif kind == "update":
            await self._update(content)
        elif kind == "presence":
            await self._share_presence(content.get("state"))

    @database_sync_to_async
    def _open(self, token):
        ticket = access.redeem_ticket(token)

        if not ticket or not access.may_edit(ticket.user, ticket.contract, ticket.side):
            return None

        return ticket, store.open_documents(ticket.contract_id)

    async def _join(self, token):
        opened = await self._open(token)

        if not opened:
            await self.close(code=UNAUTHORIZED)
            return

        ticket, (rows, deltas) = opened
        self.user, self.side = ticket.user, ticket.side
        self.contract_id = ticket.contract_id
        self.group = group_name(self.contract_id)
        await self.channel_layer.group_add(self.group, self.channel_name)
        self.watch = asyncio.create_task(self._keep_watch())

        if self.side == CLIENT:
            rows.pop(INTERNAL, None)

        await self.send_json(
            {
                "type": "init",
                # Says whether these are the documents an editor already holds.
                "epoch": str(rows[SHARED].pk),
                "docs": {
                    str(channel): base64.b64encode(bytes(row.state)).decode()
                    for channel, row in rows.items()
                },
            }
        )
        await self._pass_on(deltas)
        await self._announce(hello=True)

    @database_sync_to_async
    def _still_allowed(self) -> bool:
        self.user.refresh_from_db()
        contract = Contract.objects.select_related("tenant", "team").get(
            pk=self.contract_id
        )
        allowed = access.may_edit(self.user, contract, self.side)

        if allowed and self.side != CLIENT:
            session = access.active_session(contract)

            if session:
                session.team_seen_at = timezone.now()
                session.save(update_fields=["team_seen_at"])

        return allowed

    async def _keep_watch(self):
        """Closes the socket soon after its owner loses the right to be here."""
        while True:
            try:
                if not await self._still_allowed():
                    await self.close(code=UNAUTHORIZED)
                    return
            except Exception:
                logger.exception("Could not re-check an editor")

            await asyncio.sleep(HEARTBEAT_SECONDS)

    @database_sync_to_async
    def _store(self, channel, update):
        contract = Contract.objects.select_related("tenant", "team").get(
            pk=self.contract_id
        )

        if not access.may_edit(self.user, contract, self.side):
            raise Rejected("You can no longer edit this draft.")

        store.apply_update(
            self.contract_id,
            channel,
            update,
            self.user,
            self.side,
            session=access.active_session(contract),
        )

    async def _update(self, content):
        channel = content.get("doc")
        allowed = [SHARED] if self.side == CLIENT else [SHARED, INTERNAL]

        try:
            if channel not in allowed:
                raise Rejected("You cannot edit that.")

            data = content.get("data")
            await self._store(channel, base64.b64decode(data, validate=True))
        except (Rejected, binascii.Error, TypeError, ValueError) as exc:
            reason = str(exc) if isinstance(exc, Rejected) else "Unreadable change."
            # The editor's copy now differs from ours, so it has to start again.
            await self.send_json({"type": "rejected", "reason": reason})
            await self.close(code=REFUSED)
            return

        await self.channel_layer.group_send(
            self.group,
            {
                "type": "collab.update",
                "doc": str(channel),
                "data": data,
                "sender": self.channel_name,
            },
        )

        if not self.write_back or self.write_back.done():
            self.write_back = asyncio.create_task(self._write_back_soon())

    async def _write_back_soon(self):
        await asyncio.sleep(WRITE_BACK_SECONDS)
        # Cleared first: an edit arriving during the write schedules another.
        self.write_back = None
        await self._flush()

    async def _flush(self):
        try:
            deltas = await database_sync_to_async(store.flush)(self.contract_id)
        except Exception:
            logger.exception("Could not write back contract %s", self.contract_id)
            return

        await self._pass_on(deltas)

    async def _pass_on(self, deltas):
        for channel, delta in deltas:
            await self.channel_layer.group_send(
                self.group,
                {
                    "type": "collab.update",
                    "doc": str(channel),
                    "data": base64.b64encode(delta).decode(),
                    "sender": None,
                },
            )

    async def _share_presence(self, state):
        if not isinstance(state, dict) or len(json.dumps(state)) > MAX_PRESENCE_BYTES:
            return

        self.presence = {
            key: state[key] for key in ("focus", "pointer") if state.get(key)
        }
        await self._announce()

    async def _announce(self, hello=False):
        await self.channel_layer.group_send(
            self.group,
            {
                "type": "collab.presence",
                "peer": self.channel_name,
                # Taken from the account, so nobody can pose as someone else.
                "name": self.user.name,
                "side": str(self.side),
                "state": self.presence,
                "hello": hello,
            },
        )

    async def collab_update(self, event):
        if event["sender"] == self.channel_name:
            return

        if self.side == CLIENT and event["doc"] != SHARED:
            return

        await self.send_json(
            {"type": "update", "doc": event["doc"], "data": event["data"]}
        )

    async def collab_presence(self, event):
        if event["peer"] == self.channel_name:
            return

        state = dict(event["state"])

        if self.side == CLIENT:
            focus = state.get("focus")
            key = str(focus.get("key", "")) if isinstance(focus, dict) else ""

            # Keys read "<row or meta>:<setting>[:<part>]".
            if (key.split(":") + [""])[1] not in CLIENT_VISIBLE:
                state.pop("focus", None)

        await self.send_json(
            {
                "type": "presence",
                "peer": event["peer"],
                "name": event["name"],
                "side": event["side"],
                "state": state,
            }
        )

        # A newcomer learns who is already here.
        if event["hello"]:
            await self._announce()

    async def collab_leave(self, event):
        await self.send_json({"type": "leave", "peer": event["peer"]})

    async def collab_kick(self, event):
        if event["side"] and event["side"] != self.side:
            return

        if event["user_id"] and event["user_id"] != str(self.user.pk):
            return

        if event["reason"]:
            await self.send_json({"type": "closed", "reason": event["reason"]})

        await self.close(code=UNAUTHORIZED)
