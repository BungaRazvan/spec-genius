from rest_framework import serializers
from accounts.models import Team, TeamMembership, Tenant, TenantMembership, User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "is_demo_user"]
        read_only_fields = ["id", "email", "is_demo_user"]
