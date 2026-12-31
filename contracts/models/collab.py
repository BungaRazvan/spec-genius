import uuid

from django.conf import settings
from django.db import models

USER = settings.AUTH_USER_MODEL


class CollabDocument(models.Model):
    """The shared state of a draft that is being edited together."""

    class Channel(models.TextChoices):
        # Everyone in the session, clients included.
        SHARED = "shared", "Shared"
        # The team's own settings. Clients never receive it.
        INTERNAL = "internal", "Team only"

    class Meta:
        unique_together = ("contract", "channel")

    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="documents"
    )
    channel = models.CharField(max_length=10, choices=Channel.choices)
    state = models.BinaryField()
    # The contract's revision this state was last in step with.
    revision = models.PositiveIntegerField(default=0)
    # True until the latest state is written back to the contract's rows.
    dirty = models.BooleanField(default=False)
    updated_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    updated_at = models.DateTimeField(auto_now=True)


class CollabTicket(models.Model):
    """A single-use pass to open one editing socket."""

    class Side(models.TextChoices):
        TEAM = "team", "Team"
        CLIENT = "client", "Client"

    token_hash = models.CharField(max_length=64, unique=True)
    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="+"
    )
    user = models.ForeignKey(USER, on_delete=models.CASCADE, related_name="+")
    side = models.CharField(max_length=10, choices=Side.choices)
    expires_at = models.DateTimeField()


class CollabSession(models.Model):
    """A period in which the client may edit the draft together with the team."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    review = models.ForeignKey(
        "contracts.Review", on_delete=models.CASCADE, related_name="live_sessions"
    )
    # The draft as it was when the session started.
    base = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="+"
    )
    started_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    # Refreshed while a team member is connected.
    team_seen_at = models.DateTimeField()

    class Meta:
        ordering = ["-started_at"]


class CollabChange(models.Model):
    """Who last changed one thing during a session."""

    class Meta:
        unique_together = ("session", "target", "attribute")

    session = models.ForeignKey(
        CollabSession, on_delete=models.CASCADE, related_name="changes"
    )
    # "meta", "records:<id>" or "fields:<id>".
    target = models.CharField(max_length=60)
    attribute = models.CharField(max_length=40)
    user = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    side = models.CharField(max_length=10, choices=CollabTicket.Side.choices)
    changed_at = models.DateTimeField(auto_now=True)
