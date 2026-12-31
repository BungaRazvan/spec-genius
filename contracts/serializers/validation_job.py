from rest_framework import serializers

from contracts.models import ValidationJob


class ValidationJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = ValidationJob
        fields = [
            "id",
            "filename",
            "size",
            "status",
            "rows_checked",
            "report",
            "error",
            "created_at",
        ]
        read_only_fields = fields
