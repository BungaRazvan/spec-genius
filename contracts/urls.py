from django.urls import include, path
from rest_framework.routers import DefaultRouter

from contracts.views import (
    ContractFieldDiscussionView,
    ContractViewSet,
    PartyViewSet,
)
from contracts.views import collab, review

router = DefaultRouter()
router.register("parties", PartyViewSet, basename="party")
router.register("", ContractViewSet, basename="contract")

urlpatterns = [
    path(
        "fields/<uuid:field_id>/notes/",
        ContractFieldDiscussionView.as_view(),
        name="contract-field-discussion",
    ),
    # Before the router, which would read "reviews" as a contract's id.
    path("reviews/", review.ReviewListView.as_view()),
    path("<uuid:pk>/review/", review.ReviewView.as_view()),
    path("<uuid:pk>/review/invites/", review.ReviewInviteView.as_view()),
    path(
        "<uuid:pk>/review/participants/<uuid:participant_id>/",
        review.ReviewParticipantView.as_view(),
    ),
    path("<uuid:pk>/review/decisions/", review.ReviewDecisionView.as_view()),
    path("<uuid:pk>/review/approval/", review.ReviewApprovalView.as_view()),
    path("<uuid:pk>/collab-ticket/", collab.CollabTicketView.as_view()),
    path("<uuid:pk>/live-session/", collab.LiveSessionView.as_view()),
    path("<uuid:pk>/live-session/revert/", collab.LiveRevertView.as_view()),
    path("<uuid:pk>/comments/", review.ContractCommentView.as_view()),
    path(
        "<uuid:pk>/comments/<uuid:comment_id>/",
        review.ContractCommentDetailView.as_view(),
    ),
    path("", include(router.urls)),
]
