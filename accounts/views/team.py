import uuid


from django.utils.text import slugify
from rest_framework import status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response


from accounts.models import Team, TeamMembership, Tenant, TenantMembership
from accounts.serializers import (
    TeamMembershipWriteSerializer,
    TeamSerializer,
)


class TeamViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = TeamSerializer

    def get_queryset(self):
        tenant = self.request.tenant
        if not tenant or not tenant.supports_teams:
            return Team.objects.none()
        return Team.objects.filter(tenant=tenant).order_by("name")

    def _ensure_teams_allowed(self):
        tenant = self.request.tenant
        if not tenant or not tenant.supports_teams:
            raise PermissionDenied("Teams are only available on Enterprise accounts.")

        if not self.request.user.has_perm("accounts.manage_teams", tenant):
            raise PermissionDenied("Admin permissions required to manage teams.")

    def perform_create(self, serializer):
        self._ensure_teams_allowed()
        tenant = self.request.tenant
        base_slug = slugify(serializer.validated_data["name"])[:40] or "team"
        slug = f"{base_slug}-{uuid.uuid4().hex[:4]}"
        team = serializer.save(tenant=tenant, slug=slug)

        if self.request.membership:
            TeamMembership.objects.create(
                team=team,
                membership=self.request.membership,
                role=TeamMembership.TeamRole.LEAD,
            )

    def perform_update(self, serializer):
        self._ensure_teams_allowed()
        serializer.save()

    def perform_destroy(self, instance):
        self._ensure_teams_allowed()
        instance.delete()

    def add_member(self, request, pk=None):
        self._ensure_teams_allowed()
        team = self.get_object()
        payload = TeamMembershipWriteSerializer(data=request.data)
        payload.is_valid(raise_exception=True)

        membership = TenantMembership.objects.filter(
            id=payload.validated_data["membership_id"],
            tenant=request.tenant,
        ).first()

        if not membership:
            raise ValidationError(
                {"membership_id": "Member does not belong to this workspace."}
            )

        tm, _ = TeamMembership.objects.update_or_create(
            team=team,
            membership=membership,
            defaults={"role": payload.validated_data["role"]},
        )

        return Response(
            {"id": str(tm.id), "role": tm.role}, status=status.HTTP_201_CREATED
        )
