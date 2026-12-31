"""Disconnects someone as soon as they leave a workspace."""

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from accounts.models import TenantMembership
from contracts.collab import broadcast
from contracts.models import CollabDocument


@receiver(post_delete, sender=TenantMembership)
@receiver(post_save, sender=TenantMembership)
def recheck_editor(sender, instance, created=False, **kwargs):
    if created:
        return

    # A changed role may still allow editing; then the editor just reconnects.
    open_contracts = CollabDocument.objects.filter(
        contract__tenant_id=instance.tenant_id
    ).values_list("contract_id", flat=True)

    for contract_id in set(open_contracts):
        broadcast.kick(contract_id, user_id=instance.user_id)
