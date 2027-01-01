"""What a client may read and write. Every attribute is listed on purpose."""

import json

from rest_framework import serializers

from contracts.models import (
    Contract,
    ContractComment,
    ContractField,
    ContractRecord,
)
from contracts.models.contract import validate_encoding
from contracts.services.field_rules import MAX_PATTERN_LENGTH

MAX_RECORDS = 50
MAX_FIELDS = 500
MAX_JSON_LENGTH = 10_000

PORTAL_FIELD_ATTRIBUTES = [
    "id",
    "order",
    "name",
    "target_name",
    "field_type",
    "required",
    "nullable",
    "business_note",
    "validation_rules",
    "sample_config",
    "is_deprecated",
]
PORTAL_RECORD_ATTRIBUTES = [
    "id",
    "name",
    "description",
    "order",
    "format_settings",
    "rules",
]


class PortalFieldSerializer(serializers.ModelSerializer):
    # A client only ever sees lineage ids: they are the same in the draft and
    # in their own version, so an edit made from either screen lands correctly.
    id = serializers.UUIDField(source="lineage_id")

    class Meta:
        model = ContractField
        fields = [*PORTAL_FIELD_ATTRIBUTES, "lineage_id"]


class PortalRecordSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source="lineage_id")
    fields = PortalFieldSerializer(many=True)

    class Meta:
        model = ContractRecord
        fields = [*PORTAL_RECORD_ATTRIBUTES, "lineage_id", "fields"]


class PortalContractSerializer(serializers.ModelSerializer):
    records = PortalRecordSerializer(many=True)
    schedules = serializers.SerializerMethodField()
    party_name = serializers.CharField(source="party.name", default=None)

    class Meta:
        model = Contract
        fields = [
            "id",
            "title",
            "description",
            "version",
            "status",
            "direction",
            "format",
            "encoding",
            "delivery_method",
            "filename_pattern",
            "format_config",
            "party_name",
            "schedules",
            "records",
        ]

    def get_schedules(self, contract):
        return [
            {
                "name": item.name,
                "cadence": item.cadence,
                "timezone": item.timezone,
                "cron_expression": item.cron_expression,
            }
            for item in contract.schedules.all()
            if item.is_active
        ]


class BoundedJSONField(serializers.JSONField):
    def __init__(self, kind, **kwargs):
        self.kind = kind
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        value = super().to_internal_value(data)

        if not isinstance(value, self.kind):
            raise serializers.ValidationError("Unexpected shape.")

        if len(json.dumps(value)) > MAX_JSON_LENGTH:
            raise serializers.ValidationError("Too large.")

        return value


class ProposalFieldSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    order = serializers.IntegerField(required=False, min_value=0, max_value=100_000)
    name = serializers.CharField(max_length=255)
    target_name = serializers.CharField(
        max_length=255, required=False, allow_blank=True
    )
    field_type = serializers.ChoiceField(choices=ContractField.FieldType.choices)
    required = serializers.BooleanField(required=False)
    nullable = serializers.BooleanField(required=False)
    business_note = serializers.CharField(
        max_length=5000, required=False, allow_blank=True
    )
    validation_rules = BoundedJSONField(dict, required=False)
    sample_config = BoundedJSONField(dict, required=False)
    is_deprecated = serializers.BooleanField(required=False)

    def validate_validation_rules(self, rules):
        if len(str(rules.get("pattern") or "")) > MAX_PATTERN_LENGTH:
            raise serializers.ValidationError("The pattern is too long.")

        return rules


class ProposalRecordSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    name = serializers.CharField(max_length=255)
    description = serializers.CharField(
        max_length=5000, required=False, allow_blank=True
    )
    order = serializers.IntegerField(required=False, min_value=0, max_value=100_000)
    format_settings = BoundedJSONField(dict, required=False)
    rules = BoundedJSONField(list, required=False)

    def get_fields(self):
        # Declared here because "fields" is taken by the serializer itself.
        declared = super().get_fields()
        declared["fields"] = ProposalFieldSerializer(many=True, max_length=MAX_FIELDS)

        return declared


class ProposalSerializer(serializers.Serializer):
    description = serializers.CharField(
        max_length=20_000, required=False, allow_blank=True
    )
    format = serializers.ChoiceField(choices=Contract.Format.choices, required=False)
    encoding = serializers.CharField(
        max_length=50, required=False, validators=[validate_encoding]
    )
    filename_pattern = serializers.CharField(
        max_length=255, required=False, allow_blank=True
    )
    format_config = BoundedJSONField(dict, required=False)
    records = ProposalRecordSerializer(
        many=True, required=False, max_length=MAX_RECORDS, allow_empty=False
    )


class CommentSerializer(serializers.ModelSerializer):
    body = serializers.CharField(max_length=5000, trim_whitespace=True)
    author_name = serializers.SerializerMethodField()
    from_client = serializers.SerializerMethodField()
    is_own = serializers.SerializerMethodField()

    class Meta:
        model = ContractComment
        fields = [
            "id",
            "body",
            "record_lineage",
            "field_lineage",
            "visibility",
            "author_name",
            "from_client",
            "is_own",
            "created_at",
            "resolved_at",
            "parent",
        ]
        read_only_fields = ["id", "created_at", "resolved_at", "parent"]

    def get_author_name(self, comment):
        return comment.author.name if comment.author else "Former member"

    def get_is_own(self, comment):
        return comment.author_id == self.context.get("user_id")

    def get_from_client(self, comment):
        clients = self.context.get("client_ids", set())

        return comment.author_id in clients
