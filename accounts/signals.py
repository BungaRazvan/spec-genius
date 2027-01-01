from allauth.account.signals import email_confirmed
from django.contrib.auth.signals import user_logged_in
from django.dispatch import receiver

from accounts import invites


@receiver(email_confirmed)
def joined_on_confirming(sender, request, email_address, **kwargs):
    invites.accept(email_address.user)


# For an address confirmed before it was invited, or a workspace that was full.
@receiver(user_logged_in)
def joined_on_signing_in(sender, request, user, **kwargs):
    invites.accept(user)
