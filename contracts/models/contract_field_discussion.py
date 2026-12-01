import uuid

from django.conf import settings
from django.db import models


class ContractFieldDiscussionComment(models.Model):
    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["field", "created_at"])]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    field = models.ForeignKey(
        "contracts.ContractField",
        on_delete=models.CASCADE,
        related_name="discussion_comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contract_field_discussion_comments",
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Discussion on {self.field}"
