import uuid

from django.conf import settings
from django.core.files.storage import storages
from django.db import models


def upload_storage():
    return storages["validation_uploads"]


def upload_path(job, filename):
    # Never use the client's name on disk.
    return f"{job.tenant_id}/{job.id}"


class ValidationJob(models.Model):
    """A large file being tested by a background worker."""

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    ACTIVE = (Status.QUEUED, Status.RUNNING)

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="validation_jobs"
    )
    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="validation_jobs"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    record_id = models.CharField(max_length=36, blank=True)
    filename = models.CharField(max_length=255)
    size = models.PositiveBigIntegerField()
    upload = models.FileField(storage=upload_storage, upload_to=upload_path, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.QUEUED
    )
    rows_checked = models.PositiveBigIntegerField(default=0)
    report = models.JSONField(null=True, blank=True)
    error = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["tenant", "status"])]

    def delete_upload(self) -> None:
        if self.upload:
            self.upload.delete(save=False)
            ValidationJob.objects.filter(pk=self.pk).update(upload="")
