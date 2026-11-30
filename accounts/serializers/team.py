from rest_framework import serializers
from accounts.models import Team, TeamMembership


class TeamSerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(source="members.count", read_only=True)

    class Meta:
        model = Team
        fields = ["id", "name", "slug", "description", "member_count"]
        read_only_fields = ["id", "slug"]


class TeamMembershipWriteSerializer(serializers.Serializer):
    membership_id = serializers.UUIDField()
    role = serializers.ChoiceField(
        choices=TeamMembership.TeamRole.choices, default=TeamMembership.TeamRole.MEMBER
    )
