from rest_framework import serializers
from contracts.models import Contract, Party


class PartySerializer(serializers.ModelSerializer):
    contract_count = serializers.SerializerMethodField()

    class Meta:
        model = Party
        fields = [
            "id",
            "name",
            "code",
            "party_type",
            "contact_email",
            "notes",
            "is_defunct",
            "contract_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "contract_count", "created_at", "updated_at"]
        extra_kwargs = {"code": {"required": False, "allow_blank": True}}

    def get_contract_count(self, party) -> int:
        return party.contracts.filter(kind=Contract.Kind.STANDARD).count()

    def validate_code(self, value: str) -> str:
        tenant = self.context.get("tenant")
        if not value or not tenant:
            return value

        qs = Party.objects.filter(tenant=tenant, code=value)

        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)

        if qs.exists():
            raise serializers.ValidationError(
                "A party with this code already exists in this workspace."
            )

        return value
