import uuid

from django.db import models

from contracts.models.contract import Contract


class DeliveryProfile(models.Model):
    """One way of exchanging files with a partner. Never holds passwords or keys."""

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["party", "name"], name="uniq_delivery_profile_name"
            )
        ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    party = models.ForeignKey(
        "contracts.Party",
        on_delete=models.CASCADE,
        related_name="delivery_profiles",
    )
    name = models.CharField(max_length=80)
    method = models.CharField(max_length=20, choices=Contract.DeliveryMethod.choices)
    host = models.CharField(max_length=255, blank=True)
    port = models.PositiveIntegerField(null=True, blank=True)
    path = models.CharField(max_length=500, blank=True)
    url = models.CharField(max_length=500, blank=True)
    bucket = models.CharField(max_length=255, blank=True)
    # For the team only; not copied onto contracts.
    notes = models.TextField(blank=True, max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.party.name}: {self.name}"
