import re
from urllib.parse import parse_qsl, urlsplit

from rest_framework import serializers

from contracts.models import DeliveryProfile

SECRET_PARAMETER = re.compile(r"pass|secret|token|key|sig|credential|auth", re.I)
NO_SECRETS = "Leave out user names, passwords and keys."


class DeliveryProfileSerializer(serializers.ModelSerializer):
    port = serializers.IntegerField(
        required=False, allow_null=True, min_value=1, max_value=65535
    )

    class Meta:
        model = DeliveryProfile
        fields = [
            "id",
            "name",
            "method",
            "host",
            "port",
            "path",
            "url",
            "bucket",
            "notes",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate_name(self, value: str) -> str:
        others = self.context["party"].delivery_profiles.filter(name__iexact=value)

        if self.instance:
            others = others.exclude(pk=self.instance.pk)

        if others.exists():
            raise serializers.ValidationError("This partner already has that name.")

        return value

    def validate_host(self, value: str) -> str:
        if "@" in value:
            raise serializers.ValidationError(NO_SECRETS)

        if re.search(r"[\s/]", value):
            raise serializers.ValidationError("Enter only the server name.")

        return value

    def validate_url(self, value: str) -> str:
        if not value:
            return value

        try:
            parts = urlsplit(value)
        except ValueError:
            raise serializers.ValidationError("Enter a full address.")

        if not parts.scheme or not parts.netloc:
            raise serializers.ValidationError("Enter a full address.")

        secret_query = any(
            SECRET_PARAMETER.search(name)
            for name, _ in parse_qsl(parts.query, keep_blank_values=True)
        )

        if "@" in parts.netloc or secret_query:
            raise serializers.ValidationError(NO_SECRETS)

        return value
