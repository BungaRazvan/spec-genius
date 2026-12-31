import re

from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import AIProvider
from accounts.secret_box import SecretUnreadable, open_sealed, seal
from contracts.services.ai.providers import (
    DEFAULT_ANTHROPIC_MODEL,
    AIError,
    check_connection,
    is_available,
)


class AIProviderSerializer(serializers.Serializer):
    model = serializers.CharField(max_length=100)
    api_key = serializers.CharField(
        max_length=500, required=False, allow_blank=True, write_only=True
    )

    def validate_model(self, value):
        if not re.fullmatch(r"[A-Za-z0-9._:/-]+", value):
            raise serializers.ValidationError("That is not a model name.")

        return value


def _describe(kind, config):
    return {
        "kind": kind,
        "label": AIProvider.Kind(kind).label,
        "needs_key": kind != AIProvider.Kind.OLLAMA,
        "configured": config is not None,
        "model": config.model if config else "",
        "key_hint": config.key_hint if config else "",
        "default_model": (
            DEFAULT_ANTHROPIC_MODEL if kind == AIProvider.Kind.ANTHROPIC else ""
        ),
    }


class _AIProviderView(APIView):
    permission_classes = [IsAuthenticated]

    def _tenant(self):
        tenant = self.request.tenant

        if not tenant or not self.request.user.has_perm(
            "accounts.manage_ai_providers", tenant
        ):
            raise PermissionDenied("You cannot manage AI providers here.")

        return tenant

    def _kind(self, kind):
        if kind not in AIProvider.Kind.values or not is_available(kind):
            raise ValidationError({"detail": "Unknown provider."})

        return kind


class AIProviderListView(_AIProviderView):
    def get(self, request):
        saved = {c.kind: c for c in AIProvider.objects.filter(tenant=self._tenant())}

        return Response(
            [
                _describe(kind, saved.get(kind))
                for kind in AIProvider.Kind.values
                if is_available(kind)
            ]
        )


class AIProviderDetailView(_AIProviderView):
    def put(self, request, kind):
        tenant, kind = self._tenant(), self._kind(kind)
        serializer = AIProviderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        model = serializer.validated_data["model"]
        api_key = serializer.validated_data.get("api_key", "")
        current = AIProvider.objects.filter(tenant=tenant, kind=kind).first()
        values = {"model": model}

        if kind != AIProvider.Kind.OLLAMA:
            if api_key:
                values["sealed_key"] = seal(api_key)
                values["key_hint"] = api_key[-4:]
            else:
                # Keeping the saved key while changing the model.
                try:
                    api_key = open_sealed(current.sealed_key) if current else ""
                except SecretUnreadable:
                    api_key = ""

                if not api_key:
                    raise ValidationError({"detail": "Enter an API key."})

        try:
            check_connection(kind, model, api_key)
        except AIError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        config, _ = AIProvider.objects.update_or_create(
            tenant=tenant, kind=kind, defaults=values
        )

        return Response(_describe(kind, config))

    def delete(self, request, kind):
        AIProvider.objects.filter(tenant=self._tenant(), kind=kind).delete()

        return Response(status=status.HTTP_204_NO_CONTENT)
