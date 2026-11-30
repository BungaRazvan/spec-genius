import uuid

from django.db import models


class Role(models.Model):

    class Meta:
        unique_together = ("tenant", "name")
        ordering = ["name"]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="roles"
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    permissions = models.JSONField(default=list, blank=True)

    is_system = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    def has_perm(self, perm_codename: str) -> bool:
        return perm_codename in (self.permissions or [])

    def __str__(self):
        return f"{self.name} ({self.tenant.slug})"
