from django.urls import include, path
from rest_framework.routers import DefaultRouter

from contracts.views import ContractViewSet, PartyViewSet

router = DefaultRouter()
router.register("parties", PartyViewSet, basename="party")
router.register("", ContractViewSet, basename="contract")

urlpatterns = [
    path("", include(router.urls)),
]
