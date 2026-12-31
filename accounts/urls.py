from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ActiveTenantSettingsView,
    MeView,
    TeamViewSet,
    TenantMemberDetailView,
    TenantMemberListCreateView,
    UpgradeToEnterpriseView,
    CreateWorkspaceView,
    AIProviderDetailView,
    AIProviderListView,
)

router = DefaultRouter()
router.register("teams", TeamViewSet, basename="team")

urlpatterns = [
    path("me/", MeView.as_view(), name="accounts-me"),
    path("workspaces/", CreateWorkspaceView.as_view(), name="workspace-create"),
    path(
        "tenant/settings/", ActiveTenantSettingsView.as_view(), name="tenant-settings"
    ),
    path(
        "tenant/upgrade-enterprise/",
        UpgradeToEnterpriseView.as_view(),
        name="tenant-upgrade-enterprise",
    ),
    path(
        "tenant/ai-providers/",
        AIProviderListView.as_view(),
        name="tenant-ai-providers",
    ),
    path(
        "tenant/ai-providers/<str:kind>/",
        AIProviderDetailView.as_view(),
        name="tenant-ai-provider",
    ),
    path(
        "tenant/members/",
        TenantMemberListCreateView.as_view(),
        name="tenant-members",
    ),
    path(
        "tenant/members/<uuid:pk>/",
        TenantMemberDetailView.as_view(),
        name="tenant-member-detail",
    ),
    path(
        "teams/<uuid:pk>/members/",
        TeamViewSet.as_view({"post": "add_member"}),
        name="team-add-member",
    ),
    path("", include(router.urls)),
]
