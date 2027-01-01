import uuid

from django.conf import settings
from django.db import models


class ContractComment(models.Model):
    """A comment on a contract, one of its records or one of its fields.

    It is anchored by version family and lineage rather than a row, so it
    survives new versions and the removal of the field.
    """

    class Visibility(models.TextChoices):
        INTERNAL = "internal", "Workspace only"
        SHARED = "shared", "Shared with the client"

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["version_family", "field_lineage"])]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    version_family = models.UUIDField()
    record_lineage = models.UUIDField(null=True, blank=True)
    field_lineage = models.UUIDField(null=True, blank=True)
    review = models.ForeignKey(
        "contracts.Review",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="comments",
    )
    visibility = models.CharField(
        max_length=20, choices=Visibility.choices, default=Visibility.INTERNAL
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contract_comments",
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    # Threads are one level deep: a reply's parent is never itself a reply.
    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="replies",
    )

    def __str__(self):
        return f"Comment on {self.version_family}"
