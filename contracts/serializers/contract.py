from django.db import transaction
from rest_framework import serializers

from accounts.models import Team
from contracts.models import (
    Contract,
    ContractField,
    ContractRecord,
    ContractSchedule,
    Party,
)
from .party import PartySerializer
from .contract_schedule import ContractScheduleSerializer
from .contract_record import ContractRecordSerializer


class ContractListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for workspace contract tables/cards."""

    party_name = serializers.CharField(
        source="party.name", read_only=True, default=None
    )
    team_name = serializers.CharField(source="team.name", read_only=True, default=None)
    record_count = serializers.IntegerField(source="records.count", read_only=True)

    class Meta:
        model = Contract
        fields = [
            "id",
            "version_family",
            "title",
            "slug",
            "domain",
            "direction",
            "status",
            "version",
            "version_family",
            "parent_version",
            "format",
            "encoding",
            "delivery_method",
            "party",
            "party_name",
            "filename_pattern",
            "team",
            "team_name",
            "record_count",
            "is_defunct",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "tenant",
            "slug",
            "status",
            "version_family",
            "parent_version",
            "published_at",
            "created_at",
            "updated_at",
        ]


class ContractDetailSerializer(serializers.ModelSerializer):
    """Full contract tree serializer supporting nested create and bulk builder saves."""

    party_detail = PartySerializer(source="party", read_only=True)
    party = serializers.PrimaryKeyRelatedField(
        queryset=Party.objects.none(), required=False, allow_null=True
    )
    team = serializers.PrimaryKeyRelatedField(
        queryset=Team.objects.none(), required=False, allow_null=True
    )
    schedules = ContractScheduleSerializer(many=True, required=False)
    records = ContractRecordSerializer(many=True, required=False)

    class Meta:
        model = Contract
        fields = [
            "id",
            "version_family",
            "title",
            "slug",
            "description",
            "domain",
            "direction",
            "status",
            "version",
            "format",
            "encoding",
            "delivery_method",
            "filename_pattern",
            "format_config",
            "delivery_config",
            "party",
            "party_detail",
            "team",
            "schedules",
            "records",
            "is_defunct",
            "revision",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "revision",
            "version_family",
            "party_detail",
            # Written by the delivery-profile endpoint.
            "delivery_config",
            "created_at",
            "updated_at",
        ]
        extra_kwargs = {"slug": {"required": False, "allow_blank": True}}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        tenant = self.context.get("tenant")
        if tenant is not None:
            self.fields["party"].queryset = Party.objects.filter(
                tenant=tenant, is_defunct=False
            )
            if tenant.supports_teams:
                self.fields["team"].queryset = Team.objects.filter(tenant=tenant)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")

        if not request or not request.user.has_perm(
            "contracts.view_delivery_profiles", instance.tenant
        ):
            data["delivery_config"] = {}

        return data

    def validate_team(self, team):
        tenant = self.context.get("tenant")
        if team is not None and tenant is not None and not tenant.supports_teams:
            raise serializers.ValidationError(
                "Teams are only available in Enterprise or Demo workspaces."
            )
        return team

    def validate_slug(self, value: str) -> str:
        tenant = self.context.get("tenant")
        if not value or not tenant:
            return value
        qs = Contract.objects.filter(tenant=tenant, slug=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                "A contract with this slug already exists in this workspace."
            )
        return value

    def _sync_schedules(self, contract: Contract, schedules_data: list[dict]):
        keep_ids = []
        for item in schedules_data:
            schedule_id = item.pop("id", None)
            if schedule_id:
                schedule = contract.schedules.filter(pk=schedule_id).first()
                if schedule:
                    for attr, val in item.items():
                        setattr(schedule, attr, val)
                    schedule.save()
                    keep_ids.append(schedule.id)
                    continue
                if ContractSchedule.objects.filter(pk=schedule_id).exists():
                    raise serializers.ValidationError(
                        {"schedules": "A schedule identifier cannot be reused."}
                    )
                item["id"] = schedule_id
            created = ContractSchedule.objects.create(contract=contract, **item)
            keep_ids.append(created.id)

        contract.schedules.exclude(id__in=keep_ids).delete()

    def _sync_records_and_fields(self, contract: Contract, records_data: list[dict]):
        keep_record_ids = []
        for rec_idx, rec_item in enumerate(records_data):
            record_id = rec_item.pop("id", None)
            fields_data = rec_item.pop("fields", None)
            rec_item.setdefault("order", rec_idx)

            record = None
            if record_id:
                record = contract.records.filter(pk=record_id).first()

            if record:
                for attr, val in rec_item.items():
                    setattr(record, attr, val)
                record.save()
            else:
                if record_id and ContractRecord.objects.filter(pk=record_id).exists():
                    raise serializers.ValidationError(
                        {"records": "A record identifier cannot be reused."}
                    )
                if record_id:
                    rec_item["id"] = record_id
                record = ContractRecord.objects.create(contract=contract, **rec_item)

            keep_record_ids.append(record.id)

            if fields_data is not None:
                keep_field_ids = []
                for fld_idx, fld_item in enumerate(fields_data):
                    field_id = fld_item.pop("id", None)
                    fld_item.setdefault("order", fld_idx)

                    field_obj = None
                    if field_id:
                        field_obj = record.fields.filter(pk=field_id).first()

                    if field_obj:
                        for attr, val in fld_item.items():
                            setattr(field_obj, attr, val)
                        field_obj.save()
                    else:
                        if (
                            field_id
                            and ContractField.objects.filter(pk=field_id).exists()
                        ):
                            raise serializers.ValidationError(
                                {"records": ("A field identifier cannot be reused.")}
                            )
                        if field_id:
                            fld_item["id"] = field_id
                        field_obj = ContractField.objects.create(
                            record=record, **fld_item
                        )
                    keep_field_ids.append(field_obj.id)
                record.fields.exclude(id__in=keep_field_ids).delete()

        contract.records.exclude(id__in=keep_record_ids).delete()

    @transaction.atomic
    def create(self, validated_data):
        schedules_data = validated_data.pop("schedules", [])
        records_data = validated_data.pop("records", None)

        contract = Contract.objects.create(**validated_data)

        if schedules_data:
            self._sync_schedules(contract, schedules_data)

        # Auto-create 1 default record if none passed so single-table CSV/JSON contracts work out of the box
        if records_data is None:
            ContractRecord.objects.create(contract=contract, name="Default", order=0)
        else:
            self._sync_records_and_fields(contract, records_data)

        return contract

    @transaction.atomic
    def update(self, instance, validated_data):
        schedules_data = validated_data.pop("schedules", None)
        records_data = validated_data.pop("records", None)

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.revision += 1
        instance.save()

        if schedules_data is not None:
            self._sync_schedules(instance, schedules_data)
        if records_data is not None:
            self._sync_records_and_fields(instance, records_data)

        return instance
