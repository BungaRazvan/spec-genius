import uuid
from django.db import models


class ContractField(models.Model):
    """Represents a single column or JSON property inside a ContractRecord."""

    class Meta:
        ordering = ["order", "name"]
        indexes = [
            models.Index(fields=["record", "order"]),
            models.Index(fields=["record", "is_deprecated"]),
        ]

    class FieldType(models.TextChoices):
        STRING = "string", "Text"
        INTEGER = "integer", "Integer"
        DECIMAL = "decimal", "Decimal"
        DATE = "date", "Date"
        DATETIME = "datetime", "Date & Time"
        BOOLEAN = "boolean", "Boolean"
        ENUM = "enum", "Enum"

    class Sensitivity(models.TextChoices):
        NONE = "none", "None"
        PII = "pii", "PII"
        PHI = "phi", "PHI"
        FINANCIAL = "financial", "Financial"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    record = models.ForeignKey(
        "contracts.ContractRecord", on_delete=models.CASCADE, related_name="fields"
    )
    # Shared by the copies of this field in other versions and proposals.
    lineage_id = models.UUIDField(default=uuid.uuid4, editable=False, db_index=True)
    order = models.PositiveIntegerField(default=0)
    name = models.CharField(max_length=255)
    target_name = models.CharField(max_length=255, blank=True)
    field_type = models.CharField(
        max_length=20, choices=FieldType.choices, default=FieldType.STRING
    )
    required = models.BooleanField(default=False)
    nullable = models.BooleanField(default=True)
    sensitivity = models.CharField(
        max_length=255, choices=Sensitivity.choices, default=Sensitivity.NONE
    )

    business_note = models.TextField(blank=True)
    technical_note = models.TextField(blank=True)
    validation_rules = models.JSONField(default=dict, blank=True)
    sample_config = models.JSONField(default=dict, blank=True)
    is_deprecated = models.BooleanField(default=False)

    # The data model. A link is {"record": lineage_id, "field": lineage_id}, so it
    # still points at the right field in a copy of the contract.
    is_primary_key = models.BooleanField(default=False)
    is_unique = models.BooleanField(default=False)
    references = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"{self.record.name}.{self.name}"
