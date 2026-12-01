from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Tenant
from accounts.options import workspace_options
from accounts.serializers import (
    TenantMembershipSerializer,
    TenantSerializer,
    UserSerializer,
)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        memberships = request.user.memberships.select_related("tenant").order_by(
            "joined_at"
        )
        active_tenant = request.tenant

        return Response(
            {
                "user": UserSerializer(request.user).data,
                "active_tenant": (
                    TenantSerializer(active_tenant).data if active_tenant else None
                ),
                "active_role": request.membership.role if request.membership else None,
                "active_permissions": (
                    request.membership.effective_permissions()
                    if request.membership
                    else []
                ),
                "active_features": (
                    TenantSerializer(active_tenant).data.get("features", {})
                    if active_tenant
                    else {}
                ),
                "options": workspace_options(),
                "workspaces": TenantMembershipSerializer(memberships, many=True).data,
            }
        )
