"""Invite links, the emailed one-time codes and portal sessions."""

import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from accounts.models import User
from contracts.models import PortalSession, ReviewInvite, ReviewParticipant

INVITE_LIFETIME = timedelta(days=14)
CODE_LIFETIME = timedelta(minutes=10)
CODE_RESEND_AFTER = timedelta(seconds=30)
# Wrong codes allowed over the whole life of a link before it stops working.
MAX_CODE_ATTEMPTS = 10
SESSION_LIFETIME = timedelta(hours=12)


class InviteError(Exception):
    pass


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def create_invite(participant: ReviewParticipant) -> str:
    """Emails a new link, replacing any earlier one, and returns it."""
    token = secrets.token_urlsafe(32)
    participant.invites.filter(revoked_at=None).update(revoked_at=timezone.now())
    ReviewInvite.objects.create(
        participant=participant,
        token_hash=_hash(token),
        expires_at=timezone.now() + INVITE_LIFETIME,
    )
    # In the fragment, so it stays out of server and proxy logs.
    link = f"{settings.PORTAL_BASE_URL}/review#{token}"
    contract = participant.review.contract
    send_mail(
        f"{contract.tenant.name} asked you to review {contract.title}",
        f"Open this link to review the file contract “{contract.title}”:\n\n"
        f"{link}\n\nThe link works for {INVITE_LIFETIME.days} days. "
        "We will email you a code to confirm it is you.",
        None,
        [participant.contact.email],
    )

    return link


def find_invite(token: str) -> ReviewInvite:
    invite = (
        ReviewInvite.objects.select_related(
            "participant__contact",
            "participant__user",
            "participant__review__contract__tenant",
        )
        .filter(
            token_hash=_hash(str(token or "")),
            revoked_at=None,
            expires_at__gt=timezone.now(),
            participant__revoked_at=None,
            participant__review__status__in=("open", "published"),
            participant__review__contract__is_defunct=False,
        )
        .first()
    )

    if not invite or invite.code_attempts >= MAX_CODE_ATTEMPTS:
        raise InviteError("This link has expired or is no longer valid.")

    return invite


def account_for(invite: ReviewInvite) -> User | None:
    """The account that already owns the invited address."""
    return (
        invite.participant.user
        or User.objects.filter(email__iexact=invite.participant.contact.email).first()
    )


def send_code(invite: ReviewInvite) -> None:
    now = timezone.now()
    code = f"{secrets.randbelow(10**6):06d}"
    # One update, so two requests arriving together cannot each send a code
    # when only the later one would work.
    claimed = ReviewInvite.objects.filter(
        Q(code_sent_at=None) | Q(code_sent_at__lte=now - CODE_RESEND_AFTER),
        pk=invite.pk,
    ).update(code_hash=_hash(f"{invite.id}:{code}"), code_sent_at=now)

    if not claimed:
        return

    send_mail(
        "Your confirmation code",
        f"Your code is {code}. It works once, for "
        f"{CODE_LIFETIME.seconds // 60} minutes.",
        None,
        [invite.participant.contact.email],
    )


def check_code(invite: ReviewInvite, code: str) -> None:
    fresh = (
        invite.code_hash
        and invite.code_sent_at
        and timezone.now() - invite.code_sent_at < CODE_LIFETIME
    )

    if not fresh:
        raise InviteError("That code has expired. Ask for a new one.")

    if not secrets.compare_digest(invite.code_hash, _hash(f"{invite.id}:{code}")):
        ReviewInvite.objects.filter(pk=invite.pk).update(
            code_attempts=F("code_attempts") + 1
        )
        raise InviteError("That code is not right.")

    # Only the request that clears the code may use it.
    if not ReviewInvite.objects.filter(pk=invite.pk, code_hash=invite.code_hash).update(
        code_hash=""
    ):
        raise InviteError("That code has already been used.")


@transaction.atomic
def join(invite: ReviewInvite, user: User | None) -> User:
    """Ties the participant to an account, creating a guest if there is none."""
    participant = invite.participant

    if user is None:
        user = User(
            email=participant.contact.email, name=participant.contact.name.strip()
        )
        user.set_unusable_password()
        user.save()

    if user.is_defunct or not user.can_login or not user.is_active:
        raise InviteError("This account cannot sign in.")

    participant.user = user
    participant.save(update_fields=["user"])

    return user


def create_session(user: User) -> str:
    token = secrets.token_urlsafe(32)
    PortalSession.objects.filter(expires_at__lte=timezone.now()).delete()
    PortalSession.objects.create(
        user=user,
        token_hash=_hash(token),
        expires_at=timezone.now() + SESSION_LIFETIME,
    )

    return token


def find_session(token: str) -> PortalSession | None:
    return (
        PortalSession.objects.select_related("user")
        .filter(token_hash=_hash(token), expires_at__gt=timezone.now())
        .first()
    )


def participations(user):
    return ReviewParticipant.objects.filter(
        user=user,
        revoked_at=None,
        review__status__in=("open", "published"),
        review__contract__is_defunct=False,
    ).select_related("review__contract__tenant", "review__contract__party")
