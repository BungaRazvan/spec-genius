import logging

from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from accounts.models import TenantMembership
from billing import services, tasks

logger = logging.getLogger(__name__)


def _queue(tenant_id: str) -> None:
    try:
        tasks.sync_seats.delay(tenant_id)
    except Exception:
        # Adding a member must not fail because Redis is down; the daily
        # reconcile will catch up.
        logger.exception("Could not queue a seat sync for workspace %s", tenant_id)


@receiver(post_save, sender=TenantMembership)
@receiver(post_delete, sender=TenantMembership)
def seats_changed(sender, instance, created=True, **kwargs):
    # A role change saves without creating, and costs nothing.
    if created and services.is_enabled():
        tenant_id = str(instance.tenant_id)
        transaction.on_commit(lambda: _queue(tenant_id))
