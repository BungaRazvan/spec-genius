"""Messages to the editors of one draft, sent from ordinary request code."""

import base64
import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction

logger = logging.getLogger(__name__)


def group_name(contract_id) -> str:
    return f"collab.{contract_id}"


def send(contract_id, message: dict) -> None:
    def deliver():
        try:
            async_to_sync(get_channel_layer().group_send)(
                group_name(contract_id), message
            )
        except Exception:
            # Editors re-check on their own; a request must not fail over this.
            logger.exception("Could not reach the editors of %s", contract_id)

    transaction.on_commit(deliver)


def send_updates(contract_id, deltas) -> None:
    for channel, delta in deltas:
        send(
            contract_id,
            {
                "type": "collab.update",
                "doc": str(channel),
                "data": base64.b64encode(delta).decode(),
                "sender": None,
            },
        )


def kick(contract_id, *, side=None, user_id=None, reason="") -> None:
    """Closes matching sockets; they are refused if they may not come back."""
    send(
        contract_id,
        {
            "type": "collab.kick",
            "side": str(side) if side else None,
            "user_id": str(user_id) if user_id else None,
            "reason": reason,
        },
    )
