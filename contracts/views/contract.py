from django.db import transaction
from django.db.models import Count, Prefetch, Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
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

    def perform_update(self, serializer):
        contract = self.get_object()

        if not self.request.user.has_perm("contracts.edit_contract", contract):
            raise PermissionDenied("You do not have permission to edit this contract.")

        serializer.save()

    def destroy(self, request, *args, **kwargs):
        """Soft-defunct contracts instead of hard-deleting them."""

        contract = self.get_object()

        if not request.user.has_perm("contracts.delete_contract", contract):
            raise PermissionDenied("Only workspace admins can archive contracts.")

        contract.is_defunct = True
        contract.save(update_fields=["is_defunct", "updated_at"])

        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def clone(self, request, pk=None):
        """Duplicate a contract (including schedules, records, and fields) as a new draft."""

        source = self.get_object()

        if not request.user.has_perm(
            "contracts.view_contract", source
        ) or not request.user.has_perm("contracts.create_contract", source.tenant):
            raise PermissionDenied("You do not have permission to clone this contract.")

        new_title = request.data.get("title") or f"{source.title} (Copy)"
        new_version = request.data.get("version") or source.version

        cloned = Contract.objects.create(
            tenant=source.tenant,
            team=source.team,
            party=source.party,
            title=new_title,
            description=source.description,
            domain=source.domain,
            direction=source.direction,
            status=Contract.Status.DRAFT,
            version=new_version,
            format=source.format,
            encoding=source.encoding,
            delivery_method=source.delivery_method,
            filename_pattern=source.filename_pattern,
            format_config=dict(source.format_config),
            delivery_config=dict(source.delivery_config),
            created_by=request.user,
        )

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

        serializer = ContractDetailSerializer(
            cloned, context=self.get_serializer_context()
        )

        return Response(serializer.data, status=status.HTTP_201_CREATED)
