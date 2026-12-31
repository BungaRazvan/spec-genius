import uuid
from django.db import models


class ContractRecord(models.Model):
    """Represents a file/layout, Excel worksheet, or JSON entity/array within a Contract."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="records"
    )
    # Shared by the copies of this record in other versions and proposals.
    lineage_id = models.UUIDField(default=uuid.uuid4, editable=False, db_index=True)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)
    format_settings = models.JSONField(default=dict, blank=True)
    rules = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["order", "name"]
        indexes = [
            models.Index(fields=["contract", "order"]),
        ]

    def __str__(self):
        return f"{self.contract.title} -> {self.name}"
