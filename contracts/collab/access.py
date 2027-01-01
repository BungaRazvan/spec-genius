"""Who may edit a draft together, and the passes that let them in."""

import hashlib
import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from accounts import plan
from accounts.features import has_feature
from accounts.models import TenantMembership
from contracts.models import CollabSession, CollabTicket, Contract, Review
from contracts.services.invites import participations

TICKET_LIFETIME = timedelta(seconds=30)
# How long a session outlasts the last team member's connection.
TEAM_GRACE = timedelta(seconds=60)


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def is_editable(contract: Contract) -> bool:
    return (
        contract.kind == Contract.Kind.STANDARD
        and contract.status == Contract.Status.DRAFT
        and not contract.is_defunct
    )


def team_can_edit(user, contract: Contract) -> bool:
    return (
        is_editable(contract)
        and user.is_active
        and TenantMembership.objects.filter(tenant=contract.tenant, user=user).exists()
        and user.has_perm("contracts.edit_contract", contract)
    )


def active_session(contract: Contract) -> CollabSession | None:
    """The running live session; one the team has left is ended here."""
    session = CollabSession.objects.filter(
        review__contract=contract, ended_at=None
    ).first()

    if not session:
        return None

    stale = session.team_seen_at < timezone.now() - TEAM_GRACE

    if stale or session.review.status != Review.Status.OPEN:
        session.ended_at = timezone.now()
        session.save(update_fields=["ended_at"])
        return None

    return session


def client_can_edit(user, contract: Contract) -> bool:
    session = active_session(contract)

    return bool(
        session
        and is_editable(contract)
        and user.is_active
        and has_feature(contract.tenant, "client_review")
        and plan.is_writable(contract.tenant)
        and participations(user).filter(review=session.review).exists()
    )


def may_edit(user, contract: Contract, side: str) -> bool:
    if side == CollabTicket.Side.CLIENT:
        return client_can_edit(user, contract)

    return team_can_edit(user, contract)


def create_ticket(contract: Contract, user, side: str) -> str:
    token = secrets.token_urlsafe(32)
    CollabTicket.objects.filter(expires_at__lt=timezone.now()).delete()
    CollabTicket.objects.create(
        contract=contract,
        user=user,
        side=side,
        token_hash=_hash(token),
        expires_at=timezone.now() + TICKET_LIFETIME,
    )

    return token


@transaction.atomic
def redeem_ticket(token: str) -> CollabTicket | None:
    ticket = (
        # Only the ticket: Postgres cannot lock the optional side of a join.
        CollabTicket.objects.select_for_update(of=("self",))
        .select_related("user", "contract__tenant", "contract__team")
        .filter(token_hash=_hash(str(token)), expires_at__gt=timezone.now())
        .first()
    )

    if not ticket:
        return None

    # Deleting reports whether this call was the one that used it.
    deleted, _ = CollabTicket.objects.filter(pk=ticket.pk).delete()

    return ticket if deleted else None
