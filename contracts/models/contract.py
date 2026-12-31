import uuid
import codecs

from django.conf import settings
from django.db import models
from django.utils.text import slugify
from django.core.exceptions import ValidationError


def validate_encoding(value: str):
    if not value:
        return
    try:
        codecs.lookup(value)
    except LookupError as exc:
        raise ValidationError(f"Unsupported text encoding: '{value}'.") from exc


class Contract(models.Model):
    class Meta:
        unique_together = ("tenant", "slug", "version")
        ordering = ["-updated_at"]
        indexes = [
            models.Index(fields=["tenant", "is_defunct", "-updated_at"]),
            models.Index(fields=["tenant", "status"]),
            models.Index(fields=["tenant", "team"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "version_family", "version"],
                name="uniq_contract_family_version",
            )
        ]

    COMMON_ENCODINGS = [
        "utf-8",
        "utf-8-sig",
        "cp1252",
        "latin-1",
        "iso-8859-15",
        "utf-16",
    ]

    class Kind(models.TextChoices):
        STANDARD = "standard", "Contract"
        # Frozen starting point and editable copy of a client's version.
        BASE = "base", "Proposal base"
        PROPOSAL = "proposal", "Client proposal"

    class Direction(models.TextChoices):
        INGEST = "ingest", "Ingest"
        EXPORT = "export", "Export"
        BIDIRECTIONAL = "bidirectional", "Bidirectional"

    class Format(models.TextChoices):
        CSV = "csv", "CSV"
        EXCEL = "excel", "Excel (.xlsx)"
        JSON = "json", "JSON"
        TXT = "txt", "TXT"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        DEPRECATED = "deprecated", "Deprecated"

    class DeliveryMethod(models.TextChoices):
        SFTP_PULL = "sftp_pull", "SFTP Pull (Fetch from Remote)"
        SFTP_UPLOAD = "sftp_upload", "SFTP Upload (Push to Remote)"
        MANUAL_UPLOAD = "manual_upload", "Manual Upload"
        API = "api", "API / Webhook"
        OBJECT_STORAGE = "object_storage", "Object Storage (S3 / Bucket)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    version_family = models.UUIDField(default=uuid.uuid4, db_index=True, editable=False)
    parent_version = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="child_versions",
    )

    kind = models.CharField(
        max_length=20, choices=Kind.choices, default=Kind.STANDARD, editable=False
    )

    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="contracts"
    )
    team = models.ForeignKey(
        "accounts.Team",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contracts",
    )
    party = models.ForeignKey(
        "contracts.Party",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contracts",
    )

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    slug = models.CharField(max_length=255)
    domain = models.CharField(max_length=255)
    direction = models.CharField(max_length=255, choices=Direction.choices)
    status = models.CharField(
        max_length=255, choices=Status.choices, default=Status.DRAFT
    )
    version = models.CharField(max_length=255)
    format = models.CharField(max_length=255, blank=False, null=False)
    encoding = models.CharField(
        max_length=255,
        validators=[validate_encoding],
    )
    delivery_method = models.CharField(
        max_length=255,
        choices=DeliveryMethod.choices,
    )
    filename_pattern = models.CharField(max_length=255, blank=True)
    format_config = models.JSONField(default=dict, blank=True)
    delivery_config = models.JSONField(default=dict, blank=True)
    # The processing steps as drawn: {"nodes": [...], "edges": [...]}.
    workflow = models.JSONField(default=dict, blank=True)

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
        related_name="created_contracts",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_contracts",
    )
    updated_at = models.DateTimeField(auto_now=True)
    # Goes up with every content save, so a stale copy cannot overwrite a newer one.
    revision = models.PositiveIntegerField(default=0, editable=False)

    def clean(self):
        if self.encoding:
            self.encoding = self.encoding.strip().lower()
            validate_encoding(self.encoding)

    def save(self, *args, **kwargs):
        if self.encoding:
            self.encoding = self.encoding.strip().lower()

        if not self.slug and self.title:
            base = slugify(self.title)[:80] or "contract"
            self.slug = f"{base}-{uuid.uuid4().hex[:6]}"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} ({self.format.upper()}, v{self.version})"
