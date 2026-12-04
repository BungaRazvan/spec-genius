from typing import Optional

from django.db import transaction
from django.db.models import Count, Prefetch, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import TeamMembership
from contracts.models import (
    Contract,
    ContractField,
    ContractRecord,
    ContractSchedule,
)
from contracts.serializers import (
    ContractDetailSerializer,
    ContractListSerializer,
)

from contracts.services.versioning import _build_contract_diff
from contracts.services.file_generation.service import (
    FileGenerationService,
    GenerationRequest,
)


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

        qs = Contract.objects.filter(tenant=tenant).select_related("party", "team")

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

        serializer.save(updated_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        """Soft-defunct contracts instead of hard-deleting them."""

        contract = self.get_object()

        if not request.user.has_perm("contracts.delete_contract", contract):
            raise PermissionDenied("Only workspace admins can archive contracts.")

        contract.is_defunct = True
        contract.update_by = request.user
        contract.save(update_fields=["is_defunct", "updated_at", "updated_by"])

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

        contract_data = dict(
            tenant=source.tenant,
            team=source.team,
            party=source.party,
            title=title,
            description=source.description,
            domain=source.domain,
            direction=source.direction,
            status=Contract.Status.DRAFT,
            version=version,
            format=source.format,
            encoding=source.encoding,
            delivery_method=source.delivery_method,
            filename_pattern=source.filename_pattern,
            format_config=dict(source.format_config),
            delivery_config=dict(source.delivery_config),
            created_by=request.user,
        )
        if version_family is not None:
            contract_data["version_family"] = version_family

        cloned = Contract.objects.create(**contract_data)

        for schedule in source.schedules.all():
            ContractSchedule.objects.create(
                contract=cloned,
                name=schedule.name,
                cadence=schedule.cadence,
                timezone=schedule.timezone,
                cron_expression=schedule.cron_expression,
                schedule_config=dict(schedule.schedule_config),
                is_active=schedule.is_active,
            )

        for record in source.records.all():
            cloned_record = ContractRecord.objects.create(
                contract=cloned,
                name=record.name,
                description=record.description,
                order=record.order,
                format_settings=dict(record.format_settings),
                rules=list(record.rules),
            )
            ContractField.objects.bulk_create(
                [
                    ContractField(
                        record=cloned_record,
                        order=field.order,
                        name=field.name,
                        target_name=field.target_name,
                        field_type=field.field_type,
                        required=field.required,
                        nullable=field.nullable,
                        sensitivity=field.sensitivity,
                        business_note=field.business_note,
                        technical_note=field.technical_note,
                        validation_rules=dict(field.validation_rules),
                        sample_config=dict(field.sample_config),
                        is_deprecated=field.is_deprecated,
                    )
                    for field in record.fields.all()
                ]
            )

        return cloned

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

        return Response(_build_contract_diff(base, target))

    @action(detail=True, methods=["get"], url_path="sample")
    def sample(self, request, *args, **kwargs):
        contract = self.get_object()
        tenant = getattr(request, "tenant", None)

        if not tenant:
            raise PermissionDenied("Active workspace is required")

        if not request.user.has_perm(
            "contract.view_contract"
        ) or not request.user.has_perm("contract.generate_source"):
            raise PermissionDenied(
                "You do not have permission to generate samples for this contract."
            )

        fmt = request.query_params.get("format", "").lower()
        row_count = int(request.query_params.get("rows", 0))

        if not fmt or not row_count:
            raise ValidationError("Missing param")

        include_invalid = (
            request.query_params.get("include_invalid", "false").lower() == "true"
        )
        seed_param = int(request.query_params.get("seed"))

        try:
            generated = FileGenerationService().generate(
                GenerationRequest(
                    contract=contract,
                    format_name=fmt,
                    row_count=row_count,
                    include_invalid_row=include_invalid,
                    seed=seed_param,
                )
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        response = HttpResponse(generated.content, content_type=generated.content_type)
        response["Content-Disposition"] = f'attachment; filename="{generated.filename}"'
        return response
