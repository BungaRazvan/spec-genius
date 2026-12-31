"""The life of a background validation job."""

from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.models import Tenant
from contracts.models import ValidationJob
from contracts.services.file_validation.limits import MAX_ACTIVE_JOBS

Status = ValidationJob.Status
STALE_QUEUED = timedelta(hours=24)
KEEP_REPORTS = timedelta(days=30)


class TooManyJobs(Exception):
    pass


def finish(job_id, status: str, **changes) -> bool:
    """Moves an active job to a final state and removes its file."""
    updated = ValidationJob.objects.filter(
        pk=job_id, status__in=ValidationJob.ACTIVE
    ).update(status=status, finished_at=timezone.now(), **changes)

    job = ValidationJob.objects.filter(pk=job_id).first()

    if job:
        job.delete_upload()

    return bool(updated)


def clean_up() -> None:
    """Fails jobs that a dead or missing worker left behind; drops old ones."""
    now = timezone.now()
    time_limit = timedelta(seconds=settings.CELERY_TASK_TIME_LIMIT)
    stale = [
        (
            ValidationJob.objects.filter(
                status=Status.RUNNING, started_at__lt=now - time_limit
            ),
            "The test stopped unexpectedly. Upload the file again.",
        ),
        (
            ValidationJob.objects.filter(
                status=Status.QUEUED, created_at__lt=now - STALE_QUEUED
            ),
            "No worker picked up this test. Upload the file again.",
        ),
    ]

    for jobs, message in stale:
        for job_id in jobs.values_list("pk", flat=True):
            finish(job_id, Status.FAILED, error=message)

    ValidationJob.objects.filter(created_at__lt=now - KEEP_REPORTS).exclude(
        status__in=ValidationJob.ACTIVE
    ).delete()


def create_job(contract, user, upload, record_id: str) -> ValidationJob:
    clean_up()

    with transaction.atomic():
        # Serialises concurrent uploads from one workspace (on Postgres).
        Tenant.objects.select_for_update().get(pk=contract.tenant_id)
        active = ValidationJob.objects.filter(
            tenant_id=contract.tenant_id, status__in=ValidationJob.ACTIVE
        ).count()

        if active >= MAX_ACTIVE_JOBS:
            raise TooManyJobs(
                f"Your workspace already has {active} large files being tested. "
                "Wait for one to finish or cancel it."
            )

        job = ValidationJob(
            tenant_id=contract.tenant_id,
            contract=contract,
            created_by=user,
            record_id=record_id,
            filename=upload.name[:255],
            size=upload.size,
        )
        job.upload.save(str(job.id), upload, save=False)
        job.save()

    return job
