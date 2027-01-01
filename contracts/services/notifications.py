"""Emails that tell the other side of a review something is waiting.

They carry no comment text or field names, only where to look.
"""

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail
from django.db import transaction

# A burst of comments sends one email.
QUIET_SECONDS = 10 * 60


def _send(about, kind: str, recipient: str, subject: str, body: str) -> None:
    if not cache.add(f"review-mail:{about.pk}:{kind}:{recipient}", 1, QUIET_SECONDS):
        return

    # The action has already happened, so a mail failure must not undo it.
    transaction.on_commit(
        lambda: send_mail(subject, body, None, [recipient], fail_silently=True)
    )


def _tell_team(review, kind: str, what: str) -> None:
    """Writes to the review's owner, while they are still a member."""
    user = review.owner or review.created_by
    contract = review.contract

    if not (
        user
        and user.is_active
        and user.memberships.filter(tenant=contract.tenant).exists()
    ):
        return

    _send(
        review,
        kind,
        user.email,
        f"{contract.title}: {what}",
        f"In the review of “{contract.title}”, {what}.\n\n"
        f"{settings.PORTAL_BASE_URL}/contracts/{contract.pk}",
    )


def client_commented(review) -> None:
    _tell_team(review, "comment", "the client left a comment")


def client_sent_changes(review) -> None:
    _tell_team(review, "changes", "the client sent changes")


def client_approved(review) -> None:
    _tell_team(review, "approval", "the client approved the draft")


def team_commented(review) -> None:
    contract = review.contract
    # Only people who have already confirmed the address is theirs.
    participants = review.participants.filter(
        revoked_at=None, user__isnull=False
    ).select_related("contact")

    for participant in participants:
        _send(
            review,
            "comment",
            participant.contact.email,
            f"{contract.tenant.name} commented on {contract.title}",
            f"{contract.tenant.name} left a comment in the review of "
            f"“{contract.title}”.\n\nOpen your review link from the invite email, "
            f"or sign in at {settings.PORTAL_BASE_URL}/portal",
        )


def mentioned(contract, author, users) -> None:
    for user in users:
        if user.pk == author.pk:
            continue

        _send(
            contract,
            "mention",
            user.email,
            f"{author.name} mentioned you on {contract.title}",
            f"{author.name} mentioned you in a comment on “{contract.title}”.\n\n"
            f"{settings.PORTAL_BASE_URL}/contracts/{contract.pk}",
        )
