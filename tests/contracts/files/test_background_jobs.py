import tempfile
from datetime import timedelta
from unittest.mock import patch

from django.core.files.storage import FileSystemStorage
from django.utils import timezone

from accounts.models import Tenant
from contracts.models import ValidationJob
from contracts.services.file_validation import jobs
from contracts.services.file_validation.limits import MB
from contracts.tasks import run_validation
from contracts.views import ContractViewSet

from .test_sample_and_validation import FileTestCase

CONTENT = b"qty\n" + b"1\n" * 12_000


class JobTestCase(FileTestCase):
    def setUp(self):
        super().setUp()
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.storage = FileSystemStorage(folder.name)
        self.queued = []

        for patcher in (
            patch.object(
                ValidationJob._meta.get_field("upload"), "storage", self.storage
            ),
            # Every upload counts as large; the queue only records the job id.
            patch("contracts.views.contract.BACKGROUND_OVER_BYTES", 10),
            patch("contracts.views.contract.run_validation.delay", self.queued.append),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

        self.user = self.make_user("owner", "owner")
        self.contract = self.make_contract(records=())
        self.add_record(self.contract, "R", [("qty", "integer", {"max": 5}, {})])

    def upload(self, content=CONTENT, contract=None, user=None):
        return self.validate(
            contract or self.contract, user or self.user, content=content, name="a.csv"
        )

    def job_call(self, action, job_id=None, contract=None, user=None, method="get"):
        contract = contract or self.contract
        request = getattr(self.factory, method)("/")
        request.tenant = self.tenant
        from rest_framework.test import force_authenticate

        force_authenticate(request, user=user or self.user)
        kwargs = {"pk": str(contract.id)}
        if job_id:
            kwargs["job_id"] = str(job_id)
        response = ContractViewSet.as_view({method: action})(request, **kwargs)
        response.render()
        return response

    def stored_files(self):
        root = self.storage.location
        from pathlib import Path

        return [p for p in Path(root).rglob("*") if p.is_file()]


class BackgroundJobTests(JobTestCase):
    def test_a_large_file_is_queued_tested_and_deleted(self):
        response = self.upload()
        self.assertEqual(response.status_code, 202, response.data)
        job_id = response.data["job"]["id"]
        self.assertEqual(self.queued, [job_id])
        self.assertEqual(len(self.stored_files()), 1)

        run_validation(job_id)

        job = self.job_call("validation_job", job_id).data["job"]
        self.assertEqual(job["status"], "completed", job)
        self.assertEqual(job["rows_checked"], 12_000)
        # The filename does not follow the pattern; every row is fine.
        self.assertEqual(job["report"]["error_count"], 1)
        self.assertEqual(self.stored_files(), [])

    def test_row_limit_depends_on_the_plan(self):
        self.tenant.account_type = Tenant.AccountType.PERSONAL
        self.tenant.save()
        report = self.upload()
        # Personal uploads over 5 MB never get here, so raise this one's limit.
        run_validation(report.data["job"]["id"])
        messages = str(ValidationJob.objects.get().report["findings"])
        self.assertIn("up to 10,000 rows", messages)

    def test_size_limits(self):
        big = b"qty\n" + b"1\n" * (3 * MB)
        self.tenant.account_type = Tenant.AccountType.PERSONAL
        self.tenant.save()
        self.assertEqual(self.upload(big).status_code, 400)
        self.tenant.max_upload_mb = 10
        self.tenant.save()
        self.assertEqual(self.upload(big).status_code, 202)

    def test_only_two_jobs_at_a_time_per_workspace(self):
        first = self.upload().data["job"]["id"]
        self.assertEqual(self.upload().status_code, 202)
        self.assertEqual(self.upload().status_code, 429)

        cancelled = self.job_call("cancel_validation_job", first, method="post")
        self.assertEqual(cancelled.data["job"]["status"], "cancelled")
        self.assertEqual(self.upload().status_code, 202)

    def test_a_cancelled_job_is_not_run(self):
        job_id = self.upload().data["job"]["id"]
        self.job_call("cancel_validation_job", job_id, method="post")
        run_validation(job_id)
        job = ValidationJob.objects.get()
        self.assertEqual((job.status, job.report), ("cancelled", None))
        self.assertEqual(self.stored_files(), [])

    def test_cancelling_while_running_stops_the_test(self):
        job_id = self.upload().data["job"]["id"]

        def cancel_then_check(layout, filename, stream, max_rows, on_progress):
            jobs.finish(job_id, "cancelled")
            on_progress(2000)
            self.fail("the run should have stopped")

        with patch("contracts.tasks.validate_file", cancel_then_check):
            run_validation(job_id)

        self.assertEqual(ValidationJob.objects.get().status, "cancelled")

    def test_an_unexpected_failure_is_recorded_and_cleaned_up(self):
        job_id = self.upload().data["job"]["id"]
        with patch("contracts.tasks.validate_file", side_effect=RuntimeError("boom")):
            with self.assertLogs("contracts.tasks", "ERROR"):
                run_validation(job_id)
        job = ValidationJob.objects.get()
        self.assertEqual(job.status, "failed")
        self.assertNotIn("boom", job.error)
        self.assertEqual(self.stored_files(), [])

    def test_an_unreachable_queue_is_reported(self):
        with patch(
            "contracts.views.contract.run_validation.delay", side_effect=OSError
        ), self.assertLogs("contracts.views.contract", "ERROR"):
            self.assertEqual(self.upload().status_code, 503)
        self.assertEqual(ValidationJob.objects.get().status, "failed")
        self.assertEqual(self.stored_files(), [])

    def test_abandoned_jobs_are_failed(self):
        self.upload()
        ValidationJob.objects.update(created_at=timezone.now() - timedelta(days=2))
        jobs.clean_up()
        self.assertEqual(ValidationJob.objects.get().status, "failed")
        self.assertEqual(self.stored_files(), [])

    def test_jobs_are_private_to_their_contract_and_workspace(self):
        job_id = self.upload().data["job"]["id"]
        other = self.make_contract()
        self.assertEqual(
            self.job_call("validation_job", job_id, contract=other).status_code, 404
        )
        tenant = Tenant.objects.create(name="Other", slug="other")
        outsider = self.make_user("outsider", "owner", tenant=tenant)
        # Signed in to the right workspace header without being a member of it.
        self.assertEqual(
            self.job_call("validation_job", job_id, user=outsider).status_code, 403
        )

        self.tenant.feature_flags = {"file_validation": False}
        self.tenant.save()
        self.assertEqual(self.job_call("validation_job", job_id).status_code, 403)

    def test_the_latest_job_is_only_the_callers_own(self):
        job_id = self.upload().data["job"]["id"]
        self.assertEqual(
            self.job_call("validation_jobs").data["job"]["id"], str(job_id)
        )
        viewer = self.make_user("viewer", "viewer")
        self.assertIsNone(self.job_call("validation_jobs", user=viewer).data["job"])


class StreamingJsonTests(FileTestCase):
    def findings(self, content, settings, encoding="utf-8"):
        contract = self.make_contract("json", records=())
        contract.encoding = encoding
        contract.save()
        self.add_record(
            contract, "R", [("a", "integer", {}, {})], settings=settings
        )
        user = self.make_user(f"u{contract.slug}", "owner")
        result = self.validate(contract, user, content=content, name="a.json").data
        return result, " | ".join(f["message"] for f in result["findings"])

    def test_lists_objects_and_other_encodings(self):
        array = {"root_type": "array"}
        result, text = self.findings(b'[{"a": 1}, 2, {"a": [1]}, {"a": 3}]', array)
        self.assertEqual(result["rows_checked"], 4)
        self.assertEqual(result["error_count"], 3, text)  # includes the filename
        _, text = self.findings(b'[{"a": 1}, {', array)
        self.assertIn("Invalid JSON after item 1", text)
        _, text = self.findings(b'{"a": 1}', array)
        self.assertIn("must be a JSON list", text)
        _, text = self.findings(b'{"a": 1} x', {})
        self.assertIn("Invalid JSON", text)
        result, text = self.findings('{"a": 1}'.encode("utf-16"), {}, "utf-16")
        self.assertIn("All 1 rows passed", text)
