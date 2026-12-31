"""
ASGI config for core project.

It exposes the ASGI callable as a module-level variable named ``application``.
HTTP goes to Django; websockets carry live co-editing.

For more information on this file, see
https://docs.djangoproject.com/en/5.2/howto/deployment/asgi/
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")

# Sets Django up, so this must come before anything that imports models.
django_application = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402
from channels.security.websocket import OriginValidator  # noqa: E402
from django.conf import settings  # noqa: E402

from contracts.collab.routing import websocket_urlpatterns  # noqa: E402

application = ProtocolTypeRouter(
    {
        "http": django_application,
        "websocket": OriginValidator(
            URLRouter(websocket_urlpatterns),
            [*settings.FRONTEND_ORIGINS, *settings.ALLOWED_HOSTS],
        ),
    }
)
