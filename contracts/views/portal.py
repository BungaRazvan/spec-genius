"""Everything a client can reach. Scope always comes from their participations."""

from allauth.account.models import EmailAddress
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from accounts.branding import public_branding
from accounts import plan
from accounts.authentication import TenantSessionTokenAuthentication
from accounts.features import has_feature
from accounts.options import workspace_options
from contracts.collab import access, sync
from contracts.models import (
    CollabTicket,
    Approval,
    Contract,
    ContractComment,
    PortalSession,
    Proposal,
)
from contracts.portal_auth import PortalSessionAuthentication
from contracts.serializers.contract import ContractDetailSerializer
from contracts.serializers.portal import (
    CommentSerializer,
    PortalContractSerializer,
    ProposalSerializer,
)
from contracts.services import (
    discussion,
    invites,
    notifications,
    proposals,
    publishing,
)
from contracts.services.invites import participations
from contracts.services.file_layout import LayoutError, build_file_layout
from contracts.services.file_validation.limits import (
    DEFAULT_MAX_MB,
    DEFAULT_MAX_ROWS,
    MB,
    max_upload_bytes,
)
from contracts.services.file_validation.service import validate_file
from contracts.services.snapshots import content_hash, load

PORTAL_AUTHENTICATION = [
    PortalSessionAuthentication,
    TenantSessionTokenAuthentication,
    SessionAuthentication,
]


class RateThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        user = request.user
        ident = user.pk if user and user.is_authenticated else self.get_ident(request)

        return self.cache_format % {"scope": self.scope, "ident": ident}


class InviteThrottle(RateThrottle):
    scope = "portal-invite"
    rate = "20/min"


class FileTestThrottle(RateThrottle):
    scope = "portal-file-test"
    rate = "10/min"


class InviteOpenView(APIView):
    authentication_classes = PORTAL_AUTHENTICATION
    permission_classes = [AllowAny]
    throttle_classes = [InviteThrottle]

    def post(self, request):
        try:
            invite = invites.find_invite(request.data.get("token"))
            account = invites.account_for(invite)

            # An account with a password is only ever entered by signing in.
            if account and account.has_usable_password() and account != request.user:
                return Response({"requires_login": True})

            invites.send_code(invite)
        except invites.InviteError as exc:
            raise ValidationError({"detail": str(exc)})

        name, _, domain = invite.participant.contact.email.partition("@")

        return Response({"requires_login": False, "email": f"{name[:2]}…@{domain}"})


class InviteVerifyView(InviteOpenView):
    def post(self, request):
        try:
            invite = invites.find_invite(request.data.get("token"))
            account = invites.account_for(invite)
            has_password = bool(account and account.has_usable_password())

            if has_password and account != request.user:
                raise PermissionDenied("Sign in to your account first.")

            invites.check_code(invite, str(request.data.get("code") or "").strip())
            user = invites.join(invite, account)
        except invites.InviteError as exc:
            raise ValidationError({"detail": str(exc)})

        return Response(
            {
                "review_id": str(invite.participant.review_id),
                "session_token": (
                    None if has_password else invites.create_session(user)
                ),
            }
        )


class PortalView(APIView):
    authentication_classes = PORTAL_AUTHENTICATION
    permission_classes = [IsAuthenticated]

    def review(self, review_id, *, open_only=False):
        participant = (
            participations(self.request.user).filter(review_id=review_id).first()
        )

        if not participant or not has_feature(
            participant.review.contract.tenant, "client_review"
        ):
            raise NotFound("Review not found.")

        if self.request.method not in SAFE_METHODS and not plan.is_writable(
            participant.review.contract.tenant
        ):
            raise PermissionDenied(
                "The team's workspace is read-only, so nothing can be changed."
            )

        if open_only and participant.review.status != "open":
            raise ValidationError({"detail": "This review is finished."})

        if sync.write_back(participant.review.contract_id):
            participant.review.contract.refresh_from_db()

        return participant.review


class ReviewListView(PortalView):
    def get(self, request):
        items = [item.review for item in participations(request.user)]

        return Response(
            {
                "user": {
                    "name": request.user.name,
                    "email": request.user.email,
                    "has_password": request.user.has_usable_password(),
                },
                "reviews": [
                    {
                        "id": str(review.id),
                        "title": review.contract.title,
                        "version": review.contract.version,
                        "status": review.status,
                        "workspace": review.contract.tenant.name,
                        "branding": public_branding(review.contract.tenant),
                    }
                    for review in items
                    if has_feature(review.contract.tenant, "client_review")
                ],
            }
        )


def review_data(review) -> dict:
    current = content_hash(review.contract)
    proposal = proposals.current_proposal(review)
    changes = proposals.list_changes(proposal) if proposal else []
    last_sent = review.proposals.exclude(status=Proposal.Status.EDITING).first()

    return {
        "id": str(review.id),
        "status": review.status,
        "workspace": review.contract.tenant.name,
        "branding": public_branding(review.contract.tenant),
        # Fixed choice lists the builder's dropdowns need.
        # Sensitivity is the team's own setting, so its choices stay empty.
        "options": {**workspace_options(), "sensitivities": []},
        "content_hash": current,
        "approvals": publishing.approval_state(review, current),
        # Whether the team has opened the draft for editing together.
        "live": bool(access.active_session(review.contract)),
        "contract": PortalContractSerializer(load(review.contract_id)).data,
        "proposal": (
            {
                "status": proposal.status,
                "contract": PortalContractSerializer(load(proposal.copy_id)).data,
                "changes": changes,
                "draft_moved_on": content_hash(proposal.base) != current,
            }
            if proposal
            else None
        ),
        # What became of the changes already sent.
        "decided": (
            [
                change
                for change in proposals.list_changes(last_sent)
                if change["status"] in ("accepted", "declined")
            ]
            if last_sent
            else []
        ),
    }


class ReviewDetailView(PortalView):
    def get(self, request, review_id):
        return Response(review_data(self.review(review_id)))


class CommentView(PortalView):
    def _context(self, review):
        return {
            "client_ids": set(review.participants.values_list("user_id", flat=True)),
            "user_id": self.request.user.pk,
        }

    def get(self, request, review_id):
        review = self.review(review_id)
        comments = review.comments.filter(
            visibility=ContractComment.Visibility.SHARED
        ).select_related("author")

        return Response(
            CommentSerializer(comments, many=True, context=self._context(review)).data
        )

    def post(self, request, review_id):
        review = self.review(review_id, open_only=True)
        serializer = CommentSerializer(data=request.data, context=self._context(review))
        serializer.is_valid(raise_exception=True)
        extra = {"visibility": ContractComment.Visibility.SHARED}

        if request.data.get("parent"):
            # Only what this client can already see.
            extra = discussion.inherited(
                discussion.thread_of(
                    review.comments.filter(
                        visibility=ContractComment.Visibility.SHARED
                    ),
                    request.data["parent"],
                )
            )

        serializer.save(
            review=review,
            version_family=review.contract.version_family,
            author=request.user,
            **extra,
        )
        notifications.client_commented(review)

        return Response(serializer.data, status=201)


class ProposalView(PortalView):
    @transaction.atomic
    def put(self, request, review_id):
        review = self.review(review_id, open_only=True)
        serializer = ProposalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        records = data.pop("records", None)
        proposal = proposals.start_proposal(review, request.user)
        copy = proposal.copy

        for name, value in data.items():
            setattr(copy, name, value)

        copy.updated_by = request.user
        copy.save()

        if records is not None:
            ContractDetailSerializer()._sync_records_and_fields(
                copy, proposals.own_row_ids(copy, records)
            )

        # Sent changes must be sent again, so the team never sees them half made.
        proposal.status = Proposal.Status.EDITING
        proposal.save(update_fields=["status"])

        return Response(review_data(review))

    def delete(self, request, review_id):
        review = self.review(review_id, open_only=True)
        proposal = proposals.current_proposal(review)

        if proposal:
            proposals.delete_proposal(proposal)

        return Response(review_data(review))


class ProposalSubmitView(PortalView):
    def post(self, request, review_id):
        review = self.review(review_id, open_only=True)
        proposal = proposals.current_proposal(review)

        if not proposal:
            raise ValidationError({"detail": "There are no changes to send."})

        proposals.submit(proposal)
        notifications.client_sent_changes(review)

        return Response(review_data(review))


class CollabTicketView(PortalView):
    def post(self, request, review_id):
        review = self.review(review_id, open_only=True)
        contract = review.contract

        if not access.client_can_edit(request.user, contract):
            raise PermissionDenied("There is no live session to join.")

        return Response(
            {
                "ticket": access.create_ticket(
                    contract, request.user, CollabTicket.Side.CLIENT
                )
            }
        )


class LiveView(PortalView):
    """Polled while the page is open, so it says only whether to offer joining."""

    def get(self, request, review_id):
        review = self.review(review_id)

        return Response({"live": bool(access.active_session(review.contract))})


class ApprovalView(PortalView):
    def post(self, request, review_id):
        review = self.review(review_id, open_only=True)
        publishing.approve(
            review,
            Approval.Side.CLIENT,
            request.user,
            str(request.data.get("content_hash")),
        )
        notifications.client_approved(review)

        return Response(review_data(review))

    def delete(self, request, review_id):
        review = self.review(review_id, open_only=True)
        review.approvals.filter(side=Approval.Side.CLIENT).delete()

        return Response(review_data(review))


def use_team_patterns(theirs: Contract, draft: Contract) -> bool:
    """Swaps in the team's regular expressions, in memory only.

    Python's regex engine has no timeout, so a pattern written by someone
    outside the workspace is never run. Returns whether any were held back.
    """
    agreed = {
        field.lineage_id: (field.validation_rules or {}).get("pattern")
        for record in draft.records.all()
        for field in record.fields.all()
    }
    held_back = theirs.filename_pattern != draft.filename_pattern
    theirs.filename_pattern = draft.filename_pattern
    # The {slug} of the contract being reviewed, not of the hidden copy.
    theirs.slug = draft.slug

    for record in theirs.records.all():
        for field in record.fields.all():
            rules = dict(field.validation_rules or {})
            pattern = agreed.get(field.lineage_id)

            if rules.get("pattern") != pattern:
                held_back = True
                rules.pop("pattern", None)

                if pattern:
                    rules["pattern"] = pattern

                field.validation_rules = rules

    return held_back


class FileTestView(PortalView):
    throttle_classes = [FileTestThrottle]

    def post(self, request, review_id):
        review = self.review(review_id)
        tenant = review.contract.tenant

        if not has_feature(tenant, "file_validation"):
            raise PermissionDenied("File testing is not available for this review.")

        upload = request.FILES.get("file")
        filename = upload.name if upload else str(request.data.get("filename") or "")

        if not upload and not filename.strip():
            raise ValidationError({"detail": "Send a file, or a filename to check."})

        limit = min(max_upload_bytes(tenant), DEFAULT_MAX_MB * MB)

        if upload and upload.size > limit:
            raise ValidationError(
                {"detail": f"Files up to {limit // MB} MB can be tested."}
            )

        contract = load(review.contract_id)
        lineage = request.data.get("record")
        held_back = False

        if request.data.get("version") == "mine":
            proposal = proposals.current_proposal(review)

            if not proposal:
                raise ValidationError({"detail": "You have no version of your own."})

            theirs = load(proposal.copy_id)
            held_back = use_team_patterns(theirs, contract)
            contract = theirs

        # Clients name records by lineage; the layout wants the row.
        record_id = next(
            (
                str(record.id)
                for record in contract.records.all()
                if str(record.lineage_id) == lineage
            ),
            lineage,
        )

        try:
            layout = build_file_layout(contract, record_id)
        except LayoutError as exc:
            return Response({"detail": str(exc)}, status=400)

        report = validate_file(
            layout,
            filename,
            upload.file if upload else None,
            max_rows=DEFAULT_MAX_ROWS,
        )

        if held_back:
            report["findings"].insert(
                0,
                {
                    "level": "warn",
                    "message": "New or changed patterns are only checked once the "
                    "team accepts them. The team's current patterns were used.",
                },
            )

        return Response(report)


class AccountView(PortalView):
    """Turns a guest into an account that signs in with a password."""

    authentication_classes = [PortalSessionAuthentication]
    throttle_classes = [InviteThrottle]

    @transaction.atomic
    def post(self, request):
        user = request.user
        password = str(request.data.get("password") or "")

        if user.has_usable_password():
            raise ValidationError({"detail": "You already have an account."})

        try:
            validate_password(password, user)
        except DjangoValidationError as exc:
            raise ValidationError({"password": exc.messages})

        user.set_password(password)
        user.save(update_fields=["password"])
        # They proved they own the address with the emailed code.
        EmailAddress.objects.get_or_create(
            user=user,
            email=user.email.lower(),
            defaults={"verified": True, "primary": True},
        )
        PortalSession.objects.filter(user=user).delete()

        return Response({"email": user.email}, status=201)


class LogoutView(PortalView):
    authentication_classes = [PortalSessionAuthentication]

    def post(self, request):
        request.auth.delete()

        return Response(status=204)
