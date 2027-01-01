import uuid

from django.conf import settings
from django.db import models

USER = settings.AUTH_USER_MODEL


class PartyContact(models.Model):
    """Someone outside the workspace who can be invited to review contracts.

    Kept under the contract's party, or under the workspace when it has none.
    """

    class Meta:
        unique_together = ("party", "email")
        ordering = ["email"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "email"],
                condition=models.Q(party=None),
                name="uniq_workspace_contact_email",
            )
        ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    party = models.ForeignKey(
        "contracts.Party",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="contacts",
    )
    # Only set when there is no party to say which workspace this is.
    tenant = models.ForeignKey(
        "accounts.Tenant",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="+",
    )
    email = models.EmailField()
    name = models.CharField(max_length=255, blank=True)


class Review(models.Model):
    """One round of client review on a draft contract."""

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        PUBLISHED = "published", "Published"
        CLOSED = "closed", "Closed"

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["contract"],
                condition=models.Q(status="open"),
                name="uniq_open_review_per_contract",
            )
        ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="reviews"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    # The teammate who answers for this review.
    owner = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    published_at = models.DateTimeField(null=True, blank=True)
    # Set when an admin published without both approvals.
    override_reason = models.TextField(blank=True)
    override_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )


class ReviewParticipant(models.Model):
    class Meta:
        unique_together = ("review", "contact")
        ordering = ["created_at"]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    review = models.ForeignKey(
        Review, on_delete=models.CASCADE, related_name="participants"
    )
    contact = models.ForeignKey(
        PartyContact, on_delete=models.CASCADE, related_name="participations"
    )
    # Set once the contact proves they own the address.
    user = models.ForeignKey(
        USER,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="review_participations",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)


class ReviewInvite(models.Model):
    """An emailed link. Using it also needs a one-time code sent to the address."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    participant = models.ForeignKey(
        ReviewParticipant, on_delete=models.CASCADE, related_name="invites"
    )
    token_hash = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    code_hash = models.CharField(max_length=64, blank=True)
    code_sent_at = models.DateTimeField(null=True, blank=True)
    code_attempts = models.PositiveSmallIntegerField(default=0)


class PortalSession(models.Model):
    """A client's sign-in. It only opens the portal, never a workspace."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        USER, on_delete=models.CASCADE, related_name="portal_sessions"
    )
    token_hash = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()


class Proposal(models.Model):
    """The client's own version of the draft."""

    class Status(models.TextChoices):
        EDITING = "editing", "Being edited"
        SUBMITTED = "submitted", "Sent to the team"
        RESOLVED = "resolved", "All changes decided"

    class Meta:
        ordering = ["-created_at"]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    review = models.ForeignKey(
        Review, on_delete=models.CASCADE, related_name="proposals"
    )
    base = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="+"
    )
    copy = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="+"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.EDITING
    )
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)


class ChangeDecision(models.Model):
    class Decision(models.TextChoices):
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"

    class Meta:
        unique_together = ("proposal", "key")

    proposal = models.ForeignKey(
        Proposal, on_delete=models.CASCADE, related_name="decisions"
    )
    key = models.CharField(max_length=120)
    # What was decided on; a different value makes the change pending again.
    value_hash = models.CharField(max_length=64)
    decision = models.CharField(max_length=20, choices=Decision.choices)
    decided_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    decided_at = models.DateTimeField(auto_now=True)


class Approval(models.Model):
    class Side(models.TextChoices):
        TEAM = "team", "Team"
        CLIENT = "client", "Client"

    class Meta:
        unique_together = ("review", "side")

    review = models.ForeignKey(
        Review, on_delete=models.CASCADE, related_name="approvals"
    )
    side = models.CharField(max_length=10, choices=Side.choices)
    user = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    # The approval counts only while the contract still hashes to this.
    content_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now=True)
