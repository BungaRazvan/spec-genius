import uuid

from django.db import models
from django.utils.text import slugify


class Team(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="teams"
    )
    name = models.CharField(max_length=255)
    slug = models.SlugField()
    description = models.TextField(blank=True)
    members = models.ManyToManyField(
        "accounts.TenantMembership",
        through="accounts.TeamMembership",
        related_name="teams",
    )

    class Meta:
        unique_together = ("tenant", "slug")


class TeamMembership(models.Model):
    class TeamRole(models.TextChoices):
        LEAD = "lead", "Team Lead"
        MEMBER = "member", "Member"

    team = models.ForeignKey(Team, on_delete=models.CASCADE)
    membership = models.ForeignKey(
        "accounts.TenantMembership", on_delete=models.CASCADE
    )
    role = models.CharField(
        max_length=255, choices=TeamRole.choices, default=TeamRole.MEMBER
    )

    class Meta:
        unique_together = ("team", "membership")
