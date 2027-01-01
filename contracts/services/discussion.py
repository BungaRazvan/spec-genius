"""Comment threads, shared by the team's and the client's endpoints."""

import uuid

from rest_framework.exceptions import ValidationError

from contracts.models import ContractComment


def thread_of(comments, comment_id) -> ContractComment:
    """The first comment of the thread `comment_id` belongs to.

    `comments` is everything the caller may reply to.
    """
    try:
        comment = comments.filter(pk=uuid.UUID(str(comment_id))).first()
    except ValueError:
        comment = None

    if not comment:
        raise ValidationError({"parent": "That comment is no longer there."})

    return comment.parent or comment


def inherited(thread) -> dict:
    """A reply is about the same thing, and seen by the same people."""
    return {
        "parent": thread,
        "record_lineage": thread.record_lineage,
        "field_lineage": thread.field_lineage,
        "visibility": thread.visibility,
    }
