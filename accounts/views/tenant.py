from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from accounts import invites, plan
from accounts.models import Tenant, TenantInvite, TenantMembership
from accounts.serializers import (
    TenantInviteSerializer,
    TenantSetupSerializer,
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
            trial_ends_at=plan.new_trial_end(request.user),
            # They are already in the app, naming it themselves.
            setup_completed_at=timezone.now(),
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


def _member_manager(request) -> Tenant:
    tenant = request.tenant

    if not tenant or not request.user.has_perm("accounts.manage_members", tenant):
        raise PermissionDenied("Admin permissions required to manage members.")

    return tenant


def _require_writable(tenant) -> None:
    if not plan.is_writable(tenant):
        raise PermissionDenied(plan.LOCKED_MESSAGE)


class InviteThrottle(UserRateThrottle):
    """Invitations send email to any address, so there is a ceiling."""

    scope = "member-invite"
    rate = "30/hour"

    def allow_request(self, request, view):
        return request.method != "POST" or super().allow_request(request, view)


class TenantSetupView(APIView):
    """The welcome step. Allowed while read-only: it changes no content."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        tenant = _member_manager(request)
        serializer = TenantSetupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        tenant.name = serializer.validated_data["name"]
        tenant.intended_plan = serializer.validated_data["intended_plan"]
        tenant.setup_completed_at = tenant.setup_completed_at or timezone.now()
        tenant.save(update_fields=["name", "intended_plan", "setup_completed_at"])

        return Response(TenantSerializer(tenant).data)


class TenantInviteListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tenant = _member_manager(request)

        return Response(
            TenantInviteSerializer(
                invites.open_invites(tenant).order_by("created_at"), many=True
            ).data
        )


class TenantInviteDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        tenant = _member_manager(request)
        get_object_or_404(TenantInvite, pk=pk, tenant=tenant).delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class TenantMemberListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [InviteThrottle]

    def get(self, request):
        tenant = request.tenant

        if not tenant:
            return Response(status=status.HTTP_404_NOT_FOUND)
        memberships = tenant.memberships.select_related("user", "tenant").order_by(
            "joined_at"
        )

        return Response(TenantMembershipSerializer(memberships, many=True).data)

    @transaction.atomic
    def post(self, request):
        """Adds someone who has an account; invites someone who does not."""
        tenant = _member_manager(request)
        _require_writable(tenant)

        serializer = TenantMemberAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].lower()
        role = serializer.validated_data["role"]
        # Locked, so two requests cannot both take the last place.
        Tenant.objects.select_for_update().get(pk=tenant.pk)
        user = User.objects.filter(email__iexact=email).first()

        if user and tenant.memberships.filter(user=user).exists():
            return Response(
                {"detail": "User is already a member of this workspace."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        limit = plan.seat_limit(tenant)
        # Invitations hold a place each, apart from one being sent again.
        taken = (
            tenant.memberships.count()
            + invites.open_invites(tenant).exclude(email__iexact=email).count()
        )

        if limit is not None and taken >= limit:
            raise ValidationError(
                {"detail": "Your plan has no room for more members."}
            )

        if not user:
            try:
                invite = invites.send(tenant, email, role, request.user)
            except OSError:
                raise ValidationError(
                    {"detail": "The invitation email could not be sent."}
                )

            return Response(
                {"invite": TenantInviteSerializer(invite).data},
                status=status.HTTP_201_CREATED,
            )

        membership = TenantMembership.objects.create(
            tenant=tenant, user=user, role=role
        )
        invites.open_invites(tenant).filter(email__iexact=email).delete()

        return Response(
            TenantMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class TenantMemberDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        tenant = _member_manager(request)
        _require_writable(tenant)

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
