from django.urls import path

from contracts.views import portal

urlpatterns = [
    path("invites/open/", portal.InviteOpenView.as_view()),
    path("invites/verify/", portal.InviteVerifyView.as_view()),
    path("account/", portal.AccountView.as_view()),
    path("logout/", portal.LogoutView.as_view()),
    path("reviews/", portal.ReviewListView.as_view()),
    path("reviews/<uuid:review_id>/", portal.ReviewDetailView.as_view()),
    path("reviews/<uuid:review_id>/comments/", portal.CommentView.as_view()),
    path("reviews/<uuid:review_id>/diagrams/", portal.DiagramView.as_view()),
    path("reviews/<uuid:review_id>/proposal/", portal.ProposalView.as_view()),
    path(
        "reviews/<uuid:review_id>/proposal/submit/",
        portal.ProposalSubmitView.as_view(),
    ),
    path("reviews/<uuid:review_id>/live/", portal.LiveView.as_view()),
    path(
        "reviews/<uuid:review_id>/collab-ticket/",
        portal.CollabTicketView.as_view(),
    ),
    path("reviews/<uuid:review_id>/approval/", portal.ApprovalView.as_view()),
    path("reviews/<uuid:review_id>/validate-file/", portal.FileTestView.as_view()),
]
