from allauth.headless.contrib.rest_framework.authentication import (
    XSessionTokenAuthentication,
)

from accounts.middleware import set_active_tenant


class TenantSessionTokenAuthentication(XSessionTokenAuthentication):
    def authenticate(self, request):
        auth_result = super().authenticate(request)
        if auth_result is None:
            return None

        user, token = auth_result
        django_request = getattr(request, "_request", request)
        set_active_tenant(django_request, user)
        return user, token
