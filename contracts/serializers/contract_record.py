from rest_framework import serializers

from accounts.models import Team
from contracts.models import (
    ContractRecord,
)
from .contract_field import ContractFieldSerializer


class ContractRecordSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)
    fields = ContractFieldSerializer(many=True, required=False)

    class Meta:
        model = ContractRecord
        fields = [
            "id",
            "lineage_id",
            "name",
            "description",
            "order",
            "format_settings",
            "rules",
            "fields",
        ]
        read_only_fields = ["lineage_id"]
