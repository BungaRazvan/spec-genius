"""The team's side of editing together: tickets and live client sessions."""

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from contracts.collab import access, broadcast, history, sync
from contracts.models import CollabSession, CollabTicket, Contract
from contracts.services import proposals
from contracts.services.snapshots import load
from contracts.services.versioning import duplicate_contract
from contracts.views.review import TeamContractView


class CollabTicketView(TeamContractView):
    def post(self, request, pk):
        contract = self.contract(pk, "contracts.edit_contract")

        if not access.team_can_edit(request.user, contract):
            raise PermissionDenied("Only a draft can be edited together.")

        return Response(
            {
                "ticket": access.create_ticket(
                    contract, request.user, CollabTicket.Side.TEAM
                )
            }
        )


def session_data(review) -> dict:
    running = access.active_session(review.contract)
    session = running or review.live_sessions.first()

    if not session:
        return {"active": False, "started_at": None, "changes": []}

    return {
        "active": bool(running),
        "started_at": session.started_at,
        "changes": history.changes(session),
    }


class LiveSessionView(TeamContractView):
    def get(self, request, pk):
        return Response(session_data(self.review(pk)))

    @transaction.atomic
    def post(self, request, pk):
        review = self.review(pk)
        contract = self.contract(pk, "contracts.edit_contract")

        if not access.is_editable(contract):
            raise ValidationError({"detail": "Only a draft can be edited together."})

        if access.active_session(contract):
            raise ValidationError({"detail": "A live session is already running."})

        proposal = proposals.current_proposal(review)

        if (
            proposal
            and proposal.status == proposal.Status.SUBMITTED
            and any(map(proposals.is_open, proposals.list_changes(proposal)))
        ):
            raise ValidationError(
                {"detail": "Accept or decline the client's changes first."}
            )

        # Only the latest session's history is kept.
        Contract.objects.filter(
            pk__in=CollabSession.objects.filter(review=review).values("base_id")
        ).delete()
        base = duplicate_contract(
            load(contract.pk),
            title=contract.title,
            version=contract.version,
            created_by=request.user,
            kind=Contract.Kind.BASE,
            parent_version=contract,
        )
        CollabSession.objects.create(
            review=review,
            base=base,
            started_by=request.user,
            team_seen_at=timezone.now(),
        )

        return Response(session_data(review), status=201)

    def delete(self, request, pk):
        review = self.review(pk)
        self.contract(pk, "contracts.edit_contract")
        sync.write_back(review.contract_id)
        review.live_sessions.filter(ended_at=None).update(ended_at=timezone.now())
        broadcast.kick(
            review.contract_id,
            side=CollabTicket.Side.CLIENT,
            reason="The team ended the live session.",
        )

        return Response(session_data(review))


class LiveRevertView(TeamContractView):
    @transaction.atomic
    def post(self, request, pk):
        review = self.review(pk)
        self.contract(pk, "contracts.edit_contract")
        session = review.live_sessions.first()

        if not session:
            raise ValidationError({"detail": "There is no live session."})

        history.revert(session, str(request.data.get("key")), request.user)
        sync.rows_changed(load(review.contract_id))

        return Response(session_data(review))
