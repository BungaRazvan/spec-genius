from rest_framework import serializers

from accounts.models import Team
from contracts.models import (
    ContractField,
)


class ContractFieldSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)

    class Meta:
        model = ContractField
        fields = [
            "id",
            "order",
            "name",
            "target_name",
            "field_type",
            "required",
            "nullable",
            "sensitivity",
            "business_note",
            "technical_note",
            "validation_rules",
            "sample_config",
            "is_deprecated",
        ]
