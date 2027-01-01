"""Inviting people who have no account yet.

Nothing in the email grants access: the invitation is taken up by whoever
confirms that address, which mandatory verification proves is theirs.
"""

import logging
from datetime import timedelta

from allauth.account.models import EmailAddress
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from accounts import plan
from accounts.models import Tenant, TenantInvite, TenantMembership

logger = logging.getLogger(__name__)

INVITE_LIFETIME = timedelta(days=14)


def pending(email: str):
    return TenantInvite.objects.filter(
        email__iexact=email, expires_at__gt=timezone.now()
    )


def open_invites(tenant: Tenant):
    return tenant.invites.filter(expires_at__gt=timezone.now())


def send(tenant: Tenant, email: str, role: str, invited_by) -> TenantInvite:
    """Creates or renews an invitation and emails it. Rolled back if unsent."""
    with transaction.atomic():
        invite, _ = TenantInvite.objects.update_or_create(
            tenant=tenant,
            email=email.lower(),
            defaults={
                "role": role,
                "invited_by": invited_by,
                "expires_at": timezone.now() + INVITE_LIFETIME,
            },
        )
        send_mail(
            f"You have been invited to {tenant.name} on Spec Genius",
            f"{invited_by.get_full_name() or invited_by.email} invited you to "
            f"“{tenant.name}”.\n\nCreate your account with this email address "
            f"({invite.email}):\n{settings.PORTAL_BASE_URL}/login?mode=signup\n\n"
            f"The invitation works for {INVITE_LIFETIME.days} days.",
            None,
            [invite.email],
        )

    return invite


@transaction.atomic
def accept(user) -> None:
    """Adds the user to every workspace that invited an address they confirmed."""
    for address in EmailAddress.objects.filter(user=user, verified=True):
        for invite in pending(address.email).select_related("tenant"):
            tenant = invite.tenant
            # Locked, so two people cannot take the last place at once.
            Tenant.objects.select_for_update().get(pk=tenant.pk)
            member = tenant.memberships.filter(user=user).exists()
            limit = plan.seat_limit(tenant)

            if not member:
                # Kept for later if there is no room or the workspace lapsed.
                if not plan.is_writable(tenant) or (
                    limit is not None and tenant.memberships.count() >= limit
                ):
                    continue

                TenantMembership.objects.create(
                    tenant=tenant, user=user, role=invite.role
                )

            invite.delete()
