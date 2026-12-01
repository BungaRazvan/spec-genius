from django.urls import include, path
from rest_framework.routers import DefaultRouter

from contracts.views import (
    ContractFieldDiscussionView,
    ContractViewSet,
    PartyViewSet,
)

router = DefaultRouter()
router.register("parties", PartyViewSet, basename="party")
router.register("", ContractViewSet, basename="contract")

urlpatterns = [
    path(
        "fields/<uuid:field_id>/notes/",
        ContractFieldDiscussionView.as_view(),
        name="contract-field-discussion",
    ),
    path("", include(router.urls)),
]
