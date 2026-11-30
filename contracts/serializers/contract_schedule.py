from rest_framework import serializers

from contracts.models import (
    ContractSchedule,
)


class ContractScheduleSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)

    class Meta:
        model = ContractSchedule
        fields = [
            "id",
            "name",
            "cadence",
            "timezone",
            "cron_expression",
            "schedule_config",
            "is_active",
        ]
