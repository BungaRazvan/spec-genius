from django.urls import path

from contracts.collab.consumer import CollabConsumer

websocket_urlpatterns = [path("ws/collab/", CollabConsumer.as_asgi())]
