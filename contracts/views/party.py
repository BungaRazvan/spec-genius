from django.db.models import Count, Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from contracts.models import Contract, Party
from contracts.serializers import DeliveryProfileSerializer, PartySerializer


class PartyViewSet(viewsets.ModelViewSet):
    serializer_class = PartySerializer
    permission_classes = [IsAuthenticated]

    def _require_tenant(self):
        tenant = getattr(self.request, "tenant", None)
        if not tenant:
            raise PermissionDenied("Active workspace is required.")
        return tenant

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["tenant"] = getattr(self.request, "tenant", None)
        return context

    def get_queryset(self):
        tenant = self._require_tenant()

        if not self.request.user.has_perm("contracts.list_parties", tenant):
            raise PermissionDenied("You do not have access to this workspace.")

        qs = (
            Party.objects.filter(tenant=tenant)
            .annotate(
                active_contract_count=Count(
                    "contracts",
                    filter=Q(
                        contracts__is_defunct=False,
                        contracts__kind=Contract.Kind.STANDARD,
                    ),
                )
            )
            .order_by("name")
        )

        include_defunct = self.request.query_params.get("include_defunct") == "true"

        if not include_defunct:
            qs = qs.filter(is_defunct=False)

        party_type = self.request.query_params.get("party_type")

        if party_type:
            qs = qs.filter(party_type=party_type)

        search = self.request.query_params.get("search", "").strip()

        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(code__icontains=search))

        return qs

    def retrieve(self, request, *args, **kwargs):
        party = self.get_object()
        if not request.user.has_perm("contracts.view_party", party):
            raise PermissionDenied("You cannot view this party.")
        return super().retrieve(request, *args, **kwargs)

    def perform_create(self, serializer):
        tenant = self._require_tenant()
        if not self.request.user.has_perm("contracts.create_party", tenant):
            raise PermissionDenied("You do not have permission to create parties.")
        serializer.save(tenant=tenant, created_by=self.request.user)

    def perform_update(self, serializer):
        party = self.get_object()

        if not self.request.user.has_perm("contracts.edit_party", party):
            raise PermissionDenied("You do not have permission to edit this party.")
        serializer.save()

    def destroy(self, request, *args, **kwargs):
        """Soft-defunct parties instead of hard-deleting historical contract links."""
        party = self.get_object()
        if not request.user.has_perm("contracts.edit_party", party):
            raise PermissionDenied("You do not have permission to archive this party.")

        party.is_defunct = True
        party.save(update_fields=["is_defunct", "updated_at"])

        return Response(status=status.HTTP_204_NO_CONTENT)

    def _profile_party(self, permission: str):
        party = self.get_object()

        if not self.request.user.has_perm(permission, party.tenant):
            raise PermissionDenied("You do not have access to delivery methods.")

        return party

    def _profile_serializer(self, party, *args, **kwargs):
        context = {**self.get_serializer_context(), "party": party}

        return DeliveryProfileSerializer(*args, context=context, **kwargs)

    @action(detail=True, methods=["get", "post"], url_path="delivery-profiles")
    def delivery_profiles(self, request, *args, **kwargs):
        if request.method == "GET":
            party = self._profile_party("contracts.view_delivery_profiles")
            profiles = party.delivery_profiles.all()

            return Response(
                self._profile_serializer(party, profiles, many=True).data
            )

        party = self._profile_party("contracts.edit_delivery_profiles")
        serializer = self._profile_serializer(party, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(party=party)

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path=r"delivery-profiles/(?P<profile_id>[0-9a-f-]{36})",
    )
    def delivery_profile(self, request, profile_id=None, *args, **kwargs):
        party = self._profile_party("contracts.edit_delivery_profiles")
        profile = party.delivery_profiles.filter(pk=profile_id).first()

        if not profile:
            raise NotFound("Delivery method not found.")

        if request.method == "DELETE":
            # Contracts keep their own copy, so nothing else changes.
            profile.delete()

            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = self._profile_serializer(
            party, profile, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)
