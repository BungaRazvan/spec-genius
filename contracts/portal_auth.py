from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from contracts.services.invites import find_session

PORTAL_HEADER = "X-Portal-Token"


class PortalSessionAuthentication(BaseAuthentication):
    """Guest clients. Only portal views list it, so it opens nothing else."""

    def authenticate(self, request):
        token = request.headers.get(PORTAL_HEADER)

        if not token:
            return None

        session = find_session(token)
        user = session.user if session else None

        if not user or user.is_defunct or not user.can_login or not user.is_active:
            raise AuthenticationFailed("Your session has ended. Open your link again.")

        return user, session

    def authenticate_header(self, request):
        return PORTAL_HEADER
