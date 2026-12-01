from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Tenant, TenantMembership
from accounts.serializers import (
    TenantMemberAddSerializer,
    TenantMemberRoleUpdateSerializer,
    TenantMembershipSerializer,
    TenantSerializer,
    WorkspaceCreateSerializer,
)

User = get_user_model()


class CreateWorkspaceView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        serializer = WorkspaceCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tenant = Tenant.objects.create(
            name=serializer.validated_data["name"],
            account_type=Tenant.AccountType.PERSONAL,
            auth_policy=Tenant.AuthPolicy.STANDARD,
        )
        membership = TenantMembership.objects.create(
            tenant=tenant,
            user=request.user,
            role=TenantMembership.Role.OWNER,
        )
        return Response(
            TenantMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class UpgradeToEnterpriseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        tenant = request.tenant

        if not tenant or not request.user.has_perm(
            "accounts.update_tenant_settings", tenant
        ):
            raise PermissionDenied(
                "Only workspace owners/admins can upgrade a workspace."
            )

        tenant.account_type = Tenant.AccountType.ENTERPRISE
        if request.data.get("name"):
            tenant.name = request.data["name"]

        tenant.save()

        return Response(TenantSerializer(tenant).data)


class ActiveTenantSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not request.tenant:
            return Response(status=status.HTTP_404_NOT_FOUND)

        return Response(TenantSerializer(request.tenant).data)

    def patch(self, request):
        tenant = request.tenant

        if not tenant or not request.user.has_perm(
            "accounts.update_tenant_settings", tenant
        ):
            raise PermissionDenied(
                "Only workspace admins can update workspace settings."
            )

        restricted_fields = {"auth_policy", "allowed_email_domains", "branding"}

        if any(field in request.data for field in restricted_fields):
            if not request.user.has_perm("accounts.manage_sso_branding", tenant):
                raise PermissionDenied(
                    "SSO and custom branding require an Enterprise account."
                )

        serializer = TenantSerializer(tenant, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)


class TenantMemberListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tenant = request.tenant

        if not tenant:
            return Response(status=status.HTTP_404_NOT_FOUND)
        memberships = tenant.memberships.select_related("user", "tenant").order_by(
            "joined_at"
        )

        return Response(TenantMembershipSerializer(memberships, many=True).data)

    def post(self, request):
        tenant = request.tenant

        if not tenant or not request.user.has_perm("accounts.manage_members", tenant):
            raise PermissionDenied("Admin permissions required to manage members.")

        serializer = TenantMemberAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].lower()
        role = serializer.validated_data["role"]

        user = User.objects.filter(email__iexact=email).first()

        if not user:
            raise ValidationError({"email": "No user found with that email address."})

        membership, created = TenantMembership.objects.get_or_create(
            tenant=tenant,
            user=user,
            defaults={"role": role},
        )

        if not created:
            return Response(
                {"detail": "User is already a member of this workspace."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            TenantMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class TenantMemberDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        tenant = request.tenant

        if not tenant or not request.user.has_perm("accounts.manage_members", tenant):
            raise PermissionDenied("Admin permissions required to manage members.")

        membership = get_object_or_404(TenantMembership, pk=pk, tenant=tenant)
        serializer = TenantMemberRoleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        membership.role = serializer.validated_data["role"]
        membership.save()

        return Response(TenantMembershipSerializer(membership).data)

    def delete(self, request, pk):
        tenant = request.tenant
        if not tenant or not request.user.has_perm("accounts.manage_members", tenant):
            raise PermissionDenied("Admin permissions required to manage members.")

        membership = get_object_or_404(TenantMembership, pk=pk, tenant=tenant)

        if (
            membership.role == TenantMembership.Role.OWNER
            and tenant.memberships.filter(role=TenantMembership.Role.OWNER).count() == 1
        ):
            raise ValidationError(
                {"detail": "Cannot remove the last owner of a workspace."}
            )

        membership.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)
