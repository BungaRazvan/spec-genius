import uuid

from django.conf import settings
from django.db import models
from django.utils.text import slugify


class Party(models.Model):
    class Meta:
        unique_together = ("tenant", "code")
        ordering = ["name"]
        indexes = [
            models.Index(fields=["tenant", "is_defunct"]),
            models.Index(fields=["tenant", "party_type"]),
        ]

    class PartyType(models.TextChoices):
        SENDER = "sender", "Sender / Upstream"
        RECEIVER = "receiver", "Receiver / Downstream"
        BOTH = "both", "Sender & Receiver"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="parties"
    )

    name = models.CharField(max_length=255)
    code = models.CharField(max_length=255)
    party_type = models.CharField(
        max_length=255,
        choices=PartyType.choices,
    )
    contact_email = models.EmailField(blank=True)
    notes = models.TextField(blank=True)

    is_defunct = models.BooleanField(default=False)
    defuncted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_parties",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    def save(self, *args, **kwargs):
        if not self.code and self.name:
            base = slugify(self.name)[:50] or "party"
            self.code = f"{base}-{uuid.uuid4().hex[:4]}"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.code})"
