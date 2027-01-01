"""Who a review is waiting on, and who in the team can take part."""

from contracts.models import ContractComment, Proposal
from contracts.services import proposals, publishing


def members(contract) -> list:
    """Workspace members who can open this contract."""
    memberships = contract.tenant.memberships.select_related("user").order_by(
        "user__name"
    )

    return [
        item.user
        for item in memberships
        if item.user.is_active
        and item.user.has_perm("contracts.view_contract", contract)
    ]


def _client_is_waiting_for_an_answer(review) -> bool:
    latest = {}

    for comment in review.comments.filter(
        visibility=ContractComment.Visibility.SHARED
    ).order_by("created_at"):
        latest[comment.parent_id or comment.pk] = comment

    clients = set(review.participants.values_list("user_id", flat=True))
    clients.discard(None)

    return any(
        comment.author_id in clients
        and not (comment.parent or comment).resolved_at
        for comment in latest.values()
    )


def waiting_on(review, current_hash: str | None = None) -> str:
    """"team", "client" or "nobody"."""
    state = publishing.approval_state(review, current_hash)
    team, client = (
        bool(state[side] and state[side]["current"]) for side in ("team", "client")
    )
    proposal = review.proposals.filter(status=Proposal.Status.SUBMITTED).first()

    if proposal and any(map(proposals.is_open, proposals.list_changes(proposal))):
        return "team"

    if team and client:
        return "nobody"

    if client:
        return "team"

    # With nobody invited, the next step is the team's.
    if not review.participants.filter(revoked_at=None).exists():
        return "team"

    if team:
        return "client"

    return "team" if _client_is_waiting_for_an_answer(review) else "client"
