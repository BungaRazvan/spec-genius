"""The team's side of a client review."""

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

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
from contracts.services import invites, proposals, publishing, sharing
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
    can_manage = user.has_perm("contracts.manage_reviews", contract)

    if not review:
        return {"review": None, "can_manage": can_manage}

    current = content_hash(contract)
    proposal = review.proposals.exclude(status=Proposal.Status.EDITING).first()

    return {
        "can_manage": can_manage,
        "review": {
            "id": str(review.id),
            "status": review.status,
            "content_hash": current,
            "override_reason": review.override_reason,
            "sharing": sharing.state(review, contract, user),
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

        if not contract.party:
            raise ValidationError(
                {"detail": "Choose the contract's party before starting a review."}
            )

        if publishing.open_review(contract):
            raise ValidationError({"detail": "A review is already open."})

        Review.objects.create(contract=contract, created_by=request.user)

        return Response(review_data(contract, request.user), status=201)

    def delete(self, request, pk):
        review = self.review(pk)
        review.status = Review.Status.CLOSED
        review.save(update_fields=["status"])
        broadcast.kick(
            review.contract_id, side="client", reason="The review was closed."
        )

        return Response(status=204)


class ReviewSharingView(TeamContractView):
    def patch(self, request, pk):
        contract = self.contract(pk)

        if not request.user.has_perm("contracts.share_diagrams", contract.tenant):
            raise PermissionDenied("You do not have permission to show diagrams.")

        review = contract.reviews.exclude(status=Review.Status.CLOSED).first()

        if not review:
            raise NotFound("This contract has no review.")

        changed = []

        for name, (switch, permission, _) in sharing.DIAGRAMS.items():
            if name not in request.data:
                continue

            value = request.data[name]

            if not isinstance(value, bool):
                raise ValidationError({name: "Send true or false."})

            # Nobody may show what they cannot see; anyone allowed may hide it.
            if value and not request.user.has_perm(permission, contract):
                raise PermissionDenied("You cannot show a diagram you cannot see.")

            setattr(review, switch, value)
            changed.append(switch)

        if changed:
            review.save(update_fields=changed)

        return Response(review_data(contract, request.user))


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

        if not contract.party:
            raise ValidationError({"detail": "The contract has no party."})

        contact, _ = PartyContact.objects.get_or_create(
            party=contract.party, email=email, defaults={"name": name}
        )
        participant, _ = review.participants.get_or_create(contact=contact)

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
                comments, many=True, context={"client_ids": client_ids(reviews)}
            ).data
        )

    def post(self, request, pk):
        contract = self.contract(pk)
        serializer = CommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = None

        if serializer.validated_data.get("visibility") == "shared":
            review = self.review(pk)

        serializer.save(
            version_family=contract.version_family,
            review=review,
            author=request.user,
        )

        return Response(serializer.data, status=201)
