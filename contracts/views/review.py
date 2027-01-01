"""The team's side of a client review."""

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import SAFE_METHODS, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import plan
from accounts.models import TenantMembership
from contracts.models import (
    Approval,
    ChangeDecision,
    Contract,
    ContractComment,
    PartyContact,
    Proposal,
    Review,
)
from contracts.collab import broadcast, sync
from contracts.serializers.portal import CommentSerializer
from contracts.services import (
    discussion,
    invites,
    notifications,
    proposals,
    publishing,
    review_status,
)
from contracts.services.snapshots import content_hash


class TeamContractView(APIView):
    permission_classes = [IsAuthenticated]

    def contract(self, pk, permission="contracts.view_contract") -> Contract:
        tenant = getattr(self.request, "tenant", None)

        if not tenant:
            raise PermissionDenied("Active workspace is required.")

        contract = Contract.objects.filter(
            pk=pk, tenant=tenant, kind=Contract.Kind.STANDARD, is_defunct=False
        ).first()

        # Other teams' contracts are not admitted to exist.
        if not contract or not self.request.user.has_perm(
            "contracts.view_contract", contract
        ):
            raise NotFound("Contract not found.")

        if not self.request.user.has_perm(permission, contract):
            raise PermissionDenied("You do not have permission to do that.")

        if self.request.method not in SAFE_METHODS and not plan.is_writable(tenant):
            raise PermissionDenied(plan.LOCKED_MESSAGE)

        if sync.write_back(contract.pk):
            contract.refresh_from_db()

        return contract

    def review(self, pk, permission="contracts.manage_reviews") -> Review:
        review = publishing.open_review(self.contract(pk, permission))

        if not review:
            raise NotFound("This contract has no open review.")

        return review


def review_data(contract, user) -> dict:
    review = contract.reviews.exclude(status=Review.Status.CLOSED).first()
    can_manage = user.has_perm(
        "contracts.manage_reviews", contract
    ) and plan.is_writable(contract.tenant)

    # Who can be mentioned, or own the review.
    team = [
        {"id": str(item.pk), "name": item.name}
        for item in review_status.members(contract)
    ]

    if not review:
        return {"review": None, "can_manage": can_manage, "members": team}

    current = content_hash(contract)
    proposal = review.proposals.exclude(status=Proposal.Status.EDITING).first()

    return {
        "can_manage": can_manage,
        "members": team,
        "review": {
            "id": str(review.id),
            "status": review.status,
            "content_hash": current,
            "owner": str(review.owner_id) if review.owner_id else None,
            "waiting_on": review_status.waiting_on(review, current),
            "override_reason": review.override_reason,
            "approvals": publishing.approval_state(review, current),
            "participants": [
                {
                    "id": str(item.id),
                    "name": item.contact.name,
                    "email": item.contact.email,
                    "joined": item.user_id is not None,
                    "revoked": item.revoked_at is not None,
                }
                for item in review.participants.select_related("contact")
            ],
            "proposal": (
                {
                    "id": str(proposal.id),
                    "status": proposal.status,
                    "submitted_at": proposal.submitted_at,
                    "changes": proposals.list_changes(proposal),
                }
                if proposal
                else None
            ),
        },
    }


class ReviewView(TeamContractView):
    def get(self, request, pk):
        return Response(review_data(self.contract(pk), request.user))

    def post(self, request, pk):
        contract = self.contract(pk, "contracts.manage_reviews")

        if contract.status != Contract.Status.DRAFT:
            raise ValidationError({"detail": "Only a draft can be reviewed."})

        if publishing.open_review(contract):
            raise ValidationError({"detail": "A review is already open."})

        Review.objects.create(
            contract=contract, created_by=request.user, owner=request.user
        )

        return Response(review_data(contract, request.user), status=201)

    def patch(self, request, pk):
        review = self.review(pk)
        owner = next(
            (
                item
                for item in review_status.members(review.contract)
                if str(item.pk) == str(request.data.get("owner"))
            ),
            None,
        )

        if not owner:
            raise ValidationError({"owner": "Choose someone who can see this."})

        review.owner = owner
        review.save(update_fields=["owner"])

        return Response(review_data(review.contract, request.user))

    def delete(self, request, pk):
        review = self.review(pk)
        review.status = Review.Status.CLOSED
        review.save(update_fields=["status"])
        broadcast.kick(
            review.contract_id, side="client", reason="The review was closed."
        )

        return Response(status=204)


class ReviewInviteView(TeamContractView):
    @transaction.atomic
    def post(self, request, pk):
        review = self.review(pk)
        contract = review.contract
        email = str(request.data.get("email") or "").strip().lower()
        name = str(request.data.get("name") or "").strip()[:255]
        field = PartyContact._meta.get_field("email")

        try:
            field.clean(email, None)
        except Exception:
            raise ValidationError({"email": "Enter a valid email address."})

        if TenantMembership.objects.filter(
            tenant=contract.tenant, user__email__iexact=email
        ).exists():
            raise ValidationError(
                {"email": "This person is already a member of your workspace."}
            )

        # The party may have changed since this person was first invited.
        participant = review.participants.filter(contact__email=email).first()

        if not participant:
            owner = (
                {"party": contract.party}
                if contract.party
                else {"party": None, "tenant": contract.tenant}
            )
            contact, _ = PartyContact.objects.get_or_create(
                **owner, email=email, defaults={"name": name}
            )
            participant = review.participants.create(contact=contact)

        if participant.revoked_at:
            participant.revoked_at = None
            participant.save(update_fields=["revoked_at"])

        try:
            link = invites.create_invite(participant)
        except OSError:
            # Raising rolls the invite back.
            raise ValidationError({"detail": "The invite email could not be sent."})

        return Response(
            {"link": link, **review_data(contract, request.user)}, status=201
        )


class ReviewParticipantView(TeamContractView):
    def delete(self, request, pk, participant_id):
        review = self.review(pk)
        participant = review.participants.filter(pk=participant_id).first()

        if not participant:
            raise NotFound("No such participant.")

        participant.revoked_at = timezone.now()
        participant.save(update_fields=["revoked_at"])

        if participant.user_id:
            broadcast.kick(review.contract_id, user_id=participant.user_id)

        return Response(status=204)


class ReviewDecisionView(TeamContractView):
    def post(self, request, pk):
        review = self.review(pk)
        self.contract(pk, "contracts.edit_contract")
        proposal = proposals.current_proposal(review)
        decision = request.data.get("decision")

        if not proposal:
            raise NotFound("There are no client changes waiting.")

        if decision not in ChangeDecision.Decision.values:
            raise ValidationError({"decision": "Accept or decline."})

        proposals.decide(
            proposal,
            str(request.data.get("key")),
            decision,
            request.user,
            str(request.data.get("value_hash")),
        )
        sync.rows_changed(Contract.objects.get(pk=review.contract_id))

        return Response(review_data(review.contract, request.user))


class ReviewApprovalView(TeamContractView):
    def post(self, request, pk):
        review = self.review(pk)
        self.contract(pk, "contracts.edit_contract")
        publishing.approve(
            review,
            Approval.Side.TEAM,
            request.user,
            str(request.data.get("content_hash")),
        )

        return Response(review_data(review.contract, request.user))

    def delete(self, request, pk):
        review = self.review(pk)
        self.contract(pk, "contracts.edit_contract")
        review.approvals.filter(side=Approval.Side.TEAM).delete()

        return Response(review_data(review.contract, request.user))


def client_ids(reviews) -> set:
    return {
        user_id
        for user_id in reviews.values_list("participants__user_id", flat=True)
        if user_id
    }


class ContractCommentView(TeamContractView):
    def get(self, request, pk):
        contract = self.contract(pk)
        comments = ContractComment.objects.filter(
            version_family=contract.version_family
        ).select_related("author")
        reviews = Review.objects.filter(
            contract__version_family=contract.version_family
        )

        return Response(
            CommentSerializer(
                comments,
                many=True,
                context={"client_ids": client_ids(reviews), "user_id": request.user.pk},
            ).data
        )

    def post(self, request, pk):
        contract = self.contract(pk)
        serializer = CommentSerializer(
            data=request.data, context={"user_id": request.user.pk}
        )
        serializer.is_valid(raise_exception=True)
        extra, review = {}, None

        if request.data.get("parent"):
            thread = discussion.thread_of(
                ContractComment.objects.filter(
                    version_family=contract.version_family
                ),
                request.data["parent"],
            )
            extra = discussion.inherited(thread)
            shared = thread.visibility == ContractComment.Visibility.SHARED
        else:
            thread = None
            shared = serializer.validated_data.get("visibility") == "shared"

        if shared:
            review = self.review(pk)

            # The client cannot see a thread from an earlier review.
            if thread and thread.review_id != review.pk:
                raise ValidationError(
                    {"detail": "That thread is from an earlier review. Start a new one."}
                )

        comment = serializer.save(
            version_family=contract.version_family,
            review=review,
            author=request.user,
            **extra,
        )
        wanted = request.data.get("mentions") or []

        if isinstance(wanted, list) and wanted:
            wanted = {str(item) for item in wanted}
            notifications.mentioned(
                contract,
                request.user,
                [
                    item
                    for item in review_status.members(contract)
                    if str(item.pk) in wanted
                ],
            )

        if review:
            notifications.team_commented(review)

        return Response(serializer.data, status=201)


class ContractCommentDetailView(TeamContractView):
    def comment(self, pk, comment_id) -> ContractComment:
        contract = self.contract(pk)
        comment = ContractComment.objects.filter(
            pk=comment_id, version_family=contract.version_family
        ).first()

        if not comment:
            raise NotFound("Comment not found.")

        return comment

    def patch(self, request, pk, comment_id):
        comment = self.comment(pk, comment_id)
        resolved = request.data.get("resolved")

        if not isinstance(resolved, bool):
            raise ValidationError({"resolved": "Send true or false."})

        comment.resolved_at = timezone.now() if resolved else None
        comment.save(update_fields=["resolved_at"])

        return Response(status=204)

    def delete(self, request, pk, comment_id):
        comment = self.comment(pk, comment_id)

        # Nobody removes what someone else said, least of all a client's words.
        if comment.author_id != request.user.pk:
            raise PermissionDenied("You can only delete your own comments.")

        # Deleting it would take the replies with it.
        if comment.replies.exclude(author=request.user).exists():
            raise ValidationError(
                {"detail": "Others have replied. Resolve the thread instead."}
            )

        comment.delete()

        return Response(status=204)


class ReviewListView(APIView):
    """Every open review the member can see, for an overview."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        tenant = getattr(request, "tenant", None)

        if not tenant:
            raise PermissionDenied("Active workspace is required.")

        reviews = (
            Review.objects.filter(
                status=Review.Status.OPEN,
                contract__tenant=tenant,
                contract__is_defunct=False,
                contract__kind=Contract.Kind.STANDARD,
            )
            .select_related("contract__party", "contract__tenant", "owner")
            .order_by("-created_at")
        )

        return Response(
            [
                {
                    "id": str(item.pk),
                    "contract_id": str(item.contract_id),
                    "title": item.contract.title,
                    "version": item.contract.version,
                    "party_name": (
                        item.contract.party.name if item.contract.party else None
                    ),
                    "owner_id": str(item.owner_id) if item.owner_id else None,
                    "owner_name": item.owner.name if item.owner else None,
                    "waiting_on": review_status.waiting_on(item),
                    "open_threads": item.comments.filter(
                        parent=None, resolved_at=None
                    ).count(),
                }
                for item in reviews
                if request.user.has_perm("contracts.view_contract", item.contract)
            ]
        )
