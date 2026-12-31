import logging
import time

from celery import shared_task
from celery.exceptions import SoftTimeLimitExceeded
from django.utils import timezone

from contracts.models import ValidationJob
from contracts.services.file_layout import LayoutError, build_file_layout
from contracts.services.file_validation import jobs
from contracts.services.file_validation.limits import max_rows
from contracts.services.file_validation.service import validate_file

logger = logging.getLogger(__name__)
Status = ValidationJob.Status
# Also how quickly a cancel is noticed. Database writes are slow next to rows.
PROGRESS_EVERY_SECONDS = 2


class Cancelled(Exception):
    pass


@shared_task
def run_validation(job_id: str) -> None:
    # Claiming with an update means a redelivered task does nothing.
    claimed = ValidationJob.objects.filter(pk=job_id, status=Status.QUEUED).update(
        status=Status.RUNNING, started_at=timezone.now()
    )

    if not claimed:
        return

    job = ValidationJob.objects.select_related(
        "tenant", "contract", "contract__party"
    ).get(pk=job_id)

    saved_at = 0.0

    def on_progress(rows: int) -> None:
        nonlocal saved_at

        if time.monotonic() - saved_at < PROGRESS_EVERY_SECONDS:
            return

        saved_at = time.monotonic()
        running = ValidationJob.objects.filter(pk=job_id, status=Status.RUNNING)

        if not running.update(rows_checked=rows):
            raise Cancelled

    try:
        layout = build_file_layout(job.contract, job.record_id or None)

        with job.upload.open("rb") as stored:
            report = validate_file(
                layout,
                job.filename,
                stored.file,
                max_rows=max_rows(job.tenant),
                on_progress=on_progress,
            )

        jobs.finish(
            job_id,
            Status.COMPLETED,
            report=report,
            rows_checked=report["rows_checked"],
        )
    except Cancelled:
        job.delete_upload()
    except LayoutError as exc:
        jobs.finish(job_id, Status.FAILED, error=str(exc)[:500])
    except SoftTimeLimitExceeded:
        jobs.finish(job_id, Status.FAILED, error="The test took too long.")
    except Exception:
        logger.exception("Validation job %s failed", job_id)
        jobs.finish(job_id, Status.FAILED, error="The file could not be tested.")


@shared_task
def clean_up_validation_jobs() -> None:
    jobs.clean_up()
