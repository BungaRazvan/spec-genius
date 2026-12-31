import json
import logging
import uuid
from datetime import date
from typing import Optional

from django.db import transaction
from django.db.models import Count, Prefetch, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.features import has_feature
from accounts.models import AIProvider, TeamMembership
from contracts.services.ai.providers import AIError, is_available
from contracts.services.ai.values import AIValueSource
from contracts.models import (
    Contract,
    DeliveryProfile,
    ContractField,
    ContractRecord,
    ContractSchedule,
    ValidationJob,
)
from contracts.serializers import (
    ContractDetailSerializer,
    ContractListSerializer,
)

from contracts.services.versioning import (
    DATA_MODEL_SCOPES,
    DELIVERY_PROFILE_SCOPES,
    WORKFLOW_SCOPES,
    _build_contract_diff,
    duplicate_contract,
)
from contracts.services import calendar, data_model, delivery, sql_import, workflow
from contracts.services.file_generation.service import FileGenerationService
from contracts.collab import sync
from contracts.services.publishing import check_publish, is_signed_off
from contracts.services.revisions import check_revision
from contracts.services.snapshots import content_hash, load
from contracts.services.file_layout import LayoutError, build_file_layout
from contracts.serializers.validation_job import ValidationJobSerializer
from contracts.services.file_validation import jobs
from contracts.services.file_validation.limits import (
    BACKGROUND_OVER_BYTES,
    MB,
    max_rows,
    max_upload_bytes,
)
from contracts.services.file_validation.service import validate_file
from contracts.tasks import run_validation

MAX_SAMPLE_ROWS = 1000
logger = logging.getLogger(__name__)


class ContractViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def _require_tenant(self):
        tenant = getattr(self.request, "tenant", None)

        if not tenant:
            raise PermissionDenied("Active workspace is required.")

        return tenant

    def get_serializer_class(self):
        if self.action == "list":
            return ContractListSerializer

        return ContractDetailSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["tenant"] = getattr(self.request, "tenant", None)

        return context

    def get_queryset(self):
        tenant = self._require_tenant()
        user = self.request.user

        if not user.has_perm("contracts.list_contracts", tenant):
            raise PermissionDenied("You do not have access to this workspace.")

        qs = Contract.objects.filter(
            tenant=tenant, kind=Contract.Kind.STANDARD
        ).select_related("party", "team")

        # Team visibility: admins/owners see all; regular members see unassigned + their teams
        if tenant.supports_teams and not user.has_perm(
            "accounts.update_tenant_settings", tenant
        ):
            member_team_ids = TeamMembership.objects.filter(
                team__tenant=tenant, membership__user=user
            ).values_list("team_id", flat=True)
            qs = qs.filter(Q(team__isnull=True) | Q(team_id__in=member_team_ids))

        include_defunct = self.request.query_params.get("include_defunct") == "true"

        if not include_defunct:
            qs = qs.filter(is_defunct=False)

        # Optional filters
        for param, field_name in [
            ("status", "status"),
            ("format", "format"),
            ("domain", "domain"),
            ("direction", "direction"),
            ("party", "party_id"),
            ("team", "team_id"),
        ]:
            val = self.request.query_params.get(param)

            if val:
                qs = qs.filter(**{field_name: val})

        search = self.request.query_params.get("search", "").strip()

        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(slug__icontains=search)
                | Q(description__icontains=search)
                | Q(party__name__icontains=search)
            )

        if self.action == "list":
            return qs.annotate(record_count=Count("records")).order_by("-updated_at")

        return qs.prefetch_related(
            Prefetch(
                "schedules",
                queryset=ContractSchedule.objects.order_by("name"),
            ),
            Prefetch(
                "records",
                queryset=ContractRecord.objects.order_by(
                    "order", "name"
                ).prefetch_related(
                    Prefetch(
                        "fields",
                        queryset=ContractField.objects.order_by("order", "name"),
                    )
                ),
            ),
        )

    def get_object(self):
        contract = super().get_object()

        # Edits still only in the shared document belong to what is read here.
        if sync.write_back(contract.pk):
            contract = super().get_object()

        return contract

    def retrieve(self, request, *args, **kwargs):
        contract = self.get_object()

        if not request.user.has_perm("contracts.view_contract", contract):
            raise PermissionDenied("You cannot view this contract.")

        return super().retrieve(request, *args, **kwargs)

    def perform_create(self, serializer):
        tenant = self._require_tenant()

        if not self.request.user.has_perm("contracts.create_contract", tenant):
            raise PermissionDenied("You do not have permission to create contracts.")

        serializer.save(tenant=tenant, created_by=self.request.user)

    @transaction.atomic
    def perform_update(self, serializer):
        contract = self.get_object()

        if not self.request.user.has_perm("contracts.edit_contract", contract):
            raise PermissionDenied("You do not have permission to edit this contract.")

        check_revision(contract, self.request.data.get("revision"))
        was_active = contract.status == Contract.Status.ACTIVE
        signed_hash = content_hash(contract) if is_signed_off(contract) else None

        if (
            serializer.validated_data.get("status", contract.status)
            == Contract.Status.ACTIVE
        ):
            Contract.objects.filter(
                tenant=contract.tenant,
                version_family=contract.version_family,
                status=Contract.Status.ACTIVE,
            ).exclude(pk=contract.pk).update(
                status=Contract.Status.DEPRECATED,
                updated_at=timezone.now(),
                updated_by=self.request.user,
            )

        contract = serializer.save(updated_by=self.request.user)

        # Raising here rolls the whole save back.
        if signed_hash and content_hash(contract) != signed_hash:
            raise ValidationError(
                {"detail": "Both sides signed this version off. Start a new draft."}
            )

        if contract.status == Contract.Status.ACTIVE and not was_active:
            check_publish(
                contract,
                self.request.user,
                self.request.data.get("override_reason", ""),
            )

        sync.rows_changed(contract)

    def destroy(self, request, *args, **kwargs):
        """Soft-defunct contracts instead of hard-deleting them."""

        contract = self.get_object()

        if not request.user.has_perm("contracts.delete_contract", contract):
            raise PermissionDenied("Only workspace admins can archive contracts.")

        contract.is_defunct = True
        contract.updated_by = request.user
        contract.save(update_fields=["is_defunct", "updated_at", "updated_by"])
        sync.rows_changed(contract)

        return Response(status=status.HTTP_204_NO_CONTENT)

    def _duplicate_contract(
        self,
        source,
        request,
        *,
        title,
        version,
        version_family=None,
    ):
        if not request.user.has_perm(
            "contracts.view_contract", source
        ) or not request.user.has_perm("contracts.create_contract", source.tenant):
            raise PermissionDenied(
                "You do not have permission to create a contract from this version."
            )

        return duplicate_contract(
            source,
            title=title,
            version=version,
            version_family=version_family,
            created_by=request.user,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def clone(self, request, pk=None):
        """Create an independent draft copy of a contract."""

        source = self.get_object()
        cloned = self._duplicate_contract(
            source,
            request,
            title=request.data.get("title") or f"{source.title} (Copy)",
            version=request.data.get("version") or source.version,
        )
        serializer = ContractDetailSerializer(
            cloned, context=self.get_serializer_context()
        )

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="new-version")
    @transaction.atomic
    def new_version(self, request, pk=None):
        """Create a draft version in the same version family."""

        source = self.get_object()
        version = request.data.get("version")
        if not isinstance(version, str) or not version.strip():
            raise ValidationError({"version": "A version label is required."})
        version = version.strip()
        if Contract.objects.filter(
            tenant=source.tenant,
            version_family=source.version_family,
            version=version,
        ).exists():
            raise ValidationError(
                {"version": "This version label already exists in this contract."}
            )

        new_contract = self._duplicate_contract(
            source,
            request,
            title=source.title,
            version=version,
            version_family=source.version_family,
        )
        serializer = ContractDetailSerializer(
            new_contract, context=self.get_serializer_context()
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def publish(self, request, pk=None):
        """Publish this version and retire any previously published family version."""

        contract = self.get_object()

        if not request.user.has_perm("contracts.edit_contract", contract):
            raise PermissionDenied(
                "You do not have permission to publish this contract."
            )

        check_publish(contract, request.user, request.data.get("override_reason", ""))
        Contract.objects.filter(
            tenant=contract.tenant,
            version_family=contract.version_family,
            status=Contract.Status.ACTIVE,
        ).exclude(pk=contract.pk).update(
            status=Contract.Status.DEPRECATED,
            updated_at=timezone.now(),
            updated_by=request.user,
        )

        contract.status = Contract.Status.ACTIVE
        contract.save(update_fields=["status", "updated_at", "updated_by"])
        sync.rows_changed(contract)
        serializer = ContractDetailSerializer(
            contract, context=self.get_serializer_context()
        )

        return Response(serializer.data)

    @action(detail=True, methods=["get"])
    def diff(self, request, pk=None):

        target = self.get_object()
        user = request.user

        if not user.has_perm("contracts.view_contract", target) or not user.has_perm(
            "contracts.view_diff", target
        ):
            raise PermissionDenied("You cannot view this content")

        family_qs = self.get_queryset().filter(version_family=target.version_family)
        against_id = request.query_params.get("against")

        if against_id:
            base = family_qs.filter(pk=against_id).first()

            if not base:
                raise ValidationError(
                    {
                        "against": "Selected version is not in this contract's version family."
                    }
                )

        elif getattr(target, "parent_version_id", None):
            base = family_qs.filter(pk=target.parent_version_id).first()
        else:
            base = (
                family_qs.filter(created_at__lt=target.created_at)
                .order_by("-created_at")
                .first()
            )

        if not base:
            return Response(
                {
                    "base": None,
                    "target": {
                        "id": str(target.id),
                        "version": target.version,
                        "status": target.status,
                        "title": target.title,
                    },
                    "summary": {"breaking": 0, "additive": 0, "note": 0, "total": 0},
                    "changes": [],
                }
            )

        return Response(self._visible_diff(_build_contract_diff(base, target), target))

    def _visible_diff(self, diff: dict, contract) -> dict:
        """Leaves out what belongs to a feature the user may not see."""
        hidden = set()

        if not self.request.user.has_perm(
            "contracts.view_delivery_profiles", contract.tenant
        ):
            hidden.update(DELIVERY_PROFILE_SCOPES)

        for permission, scopes in (
            ("contracts.view_data_model", DATA_MODEL_SCOPES),
            ("contracts.view_workflow", WORKFLOW_SCOPES),
        ):
            if not self.request.user.has_perm(permission, contract):
                hidden.update(scopes)

        changes = [item for item in diff["changes"] if item["scope"] not in hidden]
        counts = {
            impact: sum(1 for item in changes if item["impact"] == impact)
            for impact in ("breaking", "additive", "note")
        }

        return {
            **diff,
            "changes": changes,
            "summary": {**counts, "total": len(changes)},
        }

    def _feature_contract(self, feature: str, *, edit: bool = False) -> Contract:
        """The contract, if the user may use the data model or the workflow on it."""
        action_name = "edit" if edit else "view"
        label = feature.replace("_", " ")
        contract = self._file_contract(
            f"contracts.{action_name}_{feature}",
            f"You do not have permission to {action_name} the {label}.",
        )

        if not edit:
            return contract

        if not self.request.user.has_perm("contracts.edit_contract", contract):
            raise PermissionDenied("You do not have permission to edit this contract.")

        if contract.status != Contract.Status.DRAFT or contract.is_defunct:
            raise ValidationError({"detail": "Only a draft can be changed."})

        return contract

    def _lock_for_change(self, contract) -> None:
        """Call inside the saving transaction, before changing anything."""
        check_revision(contract, self.request.data.get("revision"))
        contract.refresh_from_db()

    def _changed(self, contract) -> None:
        contract.revision += 1
        contract.updated_by = self.request.user
        contract.save(update_fields=["revision", "updated_by", "updated_at"])
        sync.rows_changed(contract)

    def _signed_change(self, contract, apply) -> None:
        """Changes something client sign-off covers, unless both sides signed."""
        self._lock_for_change(contract)
        signed_hash = content_hash(contract) if is_signed_off(contract) else None
        apply()

        # Raising here rolls the change back.
        if signed_hash and content_hash(contract) != signed_hash:
            raise ValidationError(
                {"detail": "Both sides signed this version off. Start a new draft."}
            )

        self._changed(contract)

    def _model_change(self, contract, apply) -> Response:
        self._signed_change(contract, apply)

        return Response(data_model.read(load(contract.pk)))

    @action(detail=False, methods=["get"], url_path="calendar")
    def calendar(self, request, *args, **kwargs):
        tenant = self._require_tenant()

        if not request.user.has_perm("contracts.view_delivery_calendar", tenant):
            raise PermissionDenied("You do not have access to the delivery calendar.")

        params = request.query_params
        tz = calendar.zone(params.get("tz") or "UTC")

        if not tz:
            raise ValidationError({"detail": "Unknown timezone."})

        try:
            first = (
                date.fromisoformat(params["from"])
                if params.get("from")
                else timezone.now().astimezone(tz).date()
            )
            days = int(params.get("days") or 7)
        except ValueError:
            raise ValidationError({"detail": "Enter a date and a number of days."})

        if not 1 <= days <= calendar.MAX_DAYS or not 2000 <= first.year <= 2100:
            raise ValidationError(
                {"detail": f"Show between 1 and {calendar.MAX_DAYS} days."}
            )

        return Response(
            calendar.build(
                self._scheduled_contracts(params.get("drafts") == "true"),
                first,
                days,
                tz,
                show_profiles=request.user.has_perm(
                    "contracts.view_delivery_profiles", tenant
                ),
            )
        )

    def _scheduled_contracts(self, drafts: bool) -> list:
        """The newest published version of each contract the user can see."""
        statuses = [Contract.Status.ACTIVE]

        if drafts:
            statuses.append(Contract.Status.DRAFT)

        queryset = (
            self.get_queryset()
            .filter(is_defunct=False, status__in=statuses)
            .prefetch_related("schedules")
            .order_by("-created_at")
        )
        newest = {}

        for contract in queryset:
            newest.setdefault((contract.version_family, contract.status), contract)

        return list(newest.values())

    @action(detail=True, methods=["get", "put"], url_path="delivery-profile")
    @transaction.atomic
    def delivery_profile(self, request, *args, **kwargs):
        contract = self._file_contract(
            "contracts.view_contract", "You cannot view this contract."
        )

        if not request.user.has_perm(
            "contracts.view_delivery_profiles", contract.tenant
        ):
            raise PermissionDenied("You do not have access to delivery methods.")

        if request.method == "PUT":
            if not request.user.has_perm("contracts.edit_contract", contract):
                raise PermissionDenied(
                    "You do not have permission to edit this contract."
                )

            if contract.status != Contract.Status.DRAFT or contract.is_defunct:
                raise ValidationError({"detail": "Only a draft can be changed."})

            profile = self._party_profile(contract)
            self._signed_change(contract, lambda: delivery.apply(contract, profile))

        return Response(delivery.read(contract))

    def _party_profile(self, contract):
        """The chosen profile, which must be the contract partner's. None clears."""
        value = self.request.data.get("profile_id")

        if not value:
            return None

        try:
            value = uuid.UUID(str(value))
        except ValueError:
            value = None

        profile = value and DeliveryProfile.objects.filter(
            pk=value, party_id=contract.party_id
        ).first()

        if not profile:
            raise ValidationError(
                {"detail": "Choose one of this partner's delivery methods."}
            )

        return profile

    @action(detail=True, methods=["get", "put"], url_path="data-model")
    @transaction.atomic
    def data_model(self, request, *args, **kwargs):
        if request.method == "GET":
            contract = self._feature_contract("data_model")

            return Response(data_model.read(load(contract.pk)))

        contract = self._feature_contract("data_model", edit=True)

        return self._model_change(
            contract,
            lambda: data_model.update(contract, request.data.get("fields")),
        )

    def _parsed_sql(self):
        try:
            return sql_import.parse(
                self.request.data.get("sql"), self.request.data.get("dialect")
            )
        except sql_import.SqlImportError as exc:
            raise ValidationError({"detail": str(exc)})

    @action(detail=True, methods=["post"], url_path="data-model/parse-sql")
    def parse_sql(self, request, *args, **kwargs):
        contract = self._feature_contract("data_model", edit=True)

        return Response(data_model.preview(contract, self._parsed_sql()))

    @action(detail=True, methods=["post"], url_path="data-model/import")
    @transaction.atomic
    def import_sql(self, request, *args, **kwargs):
        contract = self._feature_contract("data_model", edit=True)
        schema = self._parsed_sql()

        return self._model_change(
            contract, lambda: data_model.import_schema(contract, schema)
        )

    @action(detail=True, methods=["get", "put"], url_path="workflow")
    @transaction.atomic
    def workflow(self, request, *args, **kwargs):
        if request.method == "GET":
            contract = self._feature_contract("workflow")
        else:
            contract = self._feature_contract("workflow", edit=True)
            value = workflow.clean(request.data.get("workflow"))
            self._lock_for_change(contract)
            contract.workflow = value
            contract.save(update_fields=["workflow"])
            self._changed(contract)

        return Response(
            {"revision": contract.revision, "workflow": contract.workflow}
        )

    def _file_contract(self, permission: str, message: str) -> Contract:
        self._require_tenant()
        # Other workspaces and teams are not in the queryset, so they get a 404.
        contract = self.get_object()

        if not self.request.user.has_perm(permission, contract):
            raise PermissionDenied(message)

        return contract

    @action(detail=True, methods=["get", "post"], url_path="sample")
    def sample(self, request, *args, **kwargs):
        contract = self._file_contract(
            "contracts.generate_sample",
            "You do not have permission to generate samples for this contract.",
        )
        params = request.query_params

        try:
            row_count = int(params.get("rows", 10))
            seed = int(params["seed"]) if params.get("seed") else None
        except ValueError:
            raise ValidationError({"detail": "rows and seed must be whole numbers."})

        if not 1 <= row_count <= MAX_SAMPLE_ROWS:
            raise ValidationError(
                {"detail": f"rows must be between 1 and {MAX_SAMPLE_ROWS}."}
            )

        ai_source = None

        if params.get("ai"):
            # POST only: it spends the workspace's money, so it needs CSRF.
            if request.method != "POST":
                raise ValidationError({"detail": "AI generation needs a POST."})

            ai_source = AIValueSource(
                self._ai_config(contract.tenant, params["ai"]), seed
            )

        try:
            generated = FileGenerationService().generate(
                build_file_layout(contract, params.get("record")),
                row_count=row_count,
                include_invalid_row=params.get("include_invalid", "").lower() == "true",
                seed=seed,
                ai_source=ai_source,
            )
        except AIError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        except LayoutError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        response = HttpResponse(generated.content, content_type=generated.content_type)
        response["Content-Disposition"] = f'attachment; filename="{generated.filename}"'
        response["X-Content-Type-Options"] = "nosniff"

        if generated.warnings:
            # json.dumps keeps the header ASCII.
            response["X-Sample-Warnings"] = json.dumps(generated.warnings[:10])

        return response

    def _ai_config(self, tenant, kind):
        if not has_feature(tenant, "ai_providers"):
            raise PermissionDenied("Your plan does not include AI providers.")

        config = AIProvider.objects.filter(tenant=tenant, kind=kind).first()

        if not config or not is_available(kind):
            raise ValidationError({"detail": "That AI provider is not set up."})

        return config

    @action(detail=True, methods=["get"], url_path="sample-options")
    def sample_options(self, request, *args, **kwargs):
        contract = self._file_contract(
            "contracts.generate_sample",
            "You do not have permission to generate samples for this contract.",
        )
        configs = []

        if has_feature(contract.tenant, "ai_providers"):
            configs = AIProvider.objects.filter(tenant=contract.tenant)

        return Response(
            {
                "ai_providers": [
                    {
                        "kind": config.kind,
                        "label": config.get_kind_display(),
                        "model": config.model,
                    }
                    for config in configs
                    if is_available(config.kind)
                ]
            }
        )

    @action(detail=True, methods=["post"], url_path="validate-file")
    def validate_upload(self, request, *args, **kwargs):
        contract = self._file_contract(
            "contracts.validate_file",
            "You do not have permission to test files for this contract.",
        )
        upload = request.FILES.get("file")
        filename = upload.name if upload else str(request.data.get("filename") or "")

        if not upload and not filename.strip():
            raise ValidationError({"detail": "Send a file, or a filename to check."})

        limit = max_upload_bytes(contract.tenant)

        if upload and upload.size > limit:
            raise ValidationError(
                {"detail": f"Your workspace can test files up to {limit // MB} MB."}
            )

        try:
            layout = build_file_layout(contract, request.data.get("record"))
        except LayoutError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if upload and upload.size > BACKGROUND_OVER_BYTES:
            return self._start_job(contract, upload, request.data.get("record"))

        return Response(
            validate_file(
                layout,
                filename,
                upload.file if upload else None,
                max_rows=max_rows(contract.tenant),
            )
        )

    def _start_job(self, contract, upload, record_id):
        try:
            job = jobs.create_job(
                contract, self.request.user, upload, str(record_id or "")
            )
        except jobs.TooManyJobs as exc:
            return Response(
                {"detail": str(exc)}, status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        try:
            run_validation.delay(str(job.id))
        except Exception:  # the queue is unreachable
            logger.exception("Could not queue validation job %s", job.id)
            jobs.finish(job.id, ValidationJob.Status.FAILED, error="Queue unavailable.")
            return Response(
                {"detail": "Large files cannot be tested right now. Try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        job.refresh_from_db()

        return Response(
            {"job": ValidationJobSerializer(job).data},
            status=status.HTTP_202_ACCEPTED,
        )

    def _jobs_for_contract(self):
        contract = self._file_contract(
            "contracts.validate_file",
            "You do not have permission to test files for this contract.",
        )

        return ValidationJob.objects.filter(
            tenant_id=contract.tenant_id, contract=contract
        )

    def _job(self, job_id):
        job = self._jobs_for_contract().filter(pk=job_id).first()

        if not job:
            raise NotFound("No such test.")

        return job

    @action(detail=True, methods=["get"], url_path="validation-jobs")
    def validation_jobs(self, request, *args, **kwargs):
        """The caller's latest test, so the screen can pick it up again."""
        job = self._jobs_for_contract().filter(created_by=request.user).first()

        return Response({"job": ValidationJobSerializer(job).data if job else None})

    @action(
        detail=True,
        methods=["get"],
        url_path=r"validation-jobs/(?P<job_id>[0-9a-f-]{36})",
    )
    def validation_job(self, request, job_id=None, *args, **kwargs):
        return Response({"job": ValidationJobSerializer(self._job(job_id)).data})

    @action(
        detail=True,
        methods=["post"],
        url_path=r"validation-jobs/(?P<job_id>[0-9a-f-]{36})/cancel",
    )
    def cancel_validation_job(self, request, job_id=None, *args, **kwargs):
        job = self._job(job_id)
        jobs.finish(job.id, ValidationJob.Status.CANCELLED)
        job.refresh_from_db()

        return Response({"job": ValidationJobSerializer(job).data})
