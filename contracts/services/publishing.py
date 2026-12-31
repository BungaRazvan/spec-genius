"""Sign-off, and the one place that decides whether a draft may be published."""

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.rules import is_tenant_admin
from contracts.models import Approval, Contract, Review
from contracts.services.snapshots import content_hash


def open_review(contract) -> Review | None:
    return contract.reviews.filter(status=Review.Status.OPEN).first()


def approval_state(review, current_hash: str | None = None) -> dict:
    """Each side's approval; `current` is false once the draft has moved on."""
    current_hash = current_hash or content_hash(review.contract)
    state = {side: None for side in Approval.Side.values}

    for approval in review.approvals.select_related("user"):
        state[approval.side] = {
            "name": approval.user.name if approval.user else "Former member",
            "approved_at": approval.created_at,
            "current": approval.content_hash == current_hash,
        }

    return state


def approve(review, side: str, user, seen_hash: str) -> None:
    current = content_hash(review.contract)

    if seen_hash != current:
        raise ValidationError(
            {"detail": "The draft changed since you loaded it. Review it again."}
        )

    Approval.objects.update_or_create(
        review=review, side=side, defaults={"user": user, "content_hash": current}
    )


def check_publish(contract: Contract, user, override_reason: str = "") -> None:
    """Call inside the publishing transaction, after the last edit."""
    review = open_review(contract)

    if not review:
        return

    state = approval_state(review)

    if not all(state[side] and state[side]["current"] for side in state):
        reason = str(override_reason or "").strip()

        if not reason or not is_tenant_admin(user, contract.tenant):
            raise ValidationError(
                {
                    "detail": "Both sides must approve this draft before it is published.",
                    "code": "approval_required",
                }
            )

        review.override_reason = reason[:2000]
        review.override_by = user

    review.status = Review.Status.PUBLISHED
    review.published_at = timezone.now()
    review.save()


def is_signed_off(contract: Contract) -> bool:
    """Published with both approvals, so its content may not change."""
    return contract.reviews.filter(
        status=Review.Status.PUBLISHED, override_reason=""
    ).exists()
