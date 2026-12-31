import uuid

from django.db import models


class AIProvider(models.Model):
    """A workspace's own account with an AI provider."""

    class Kind(models.TextChoices):
        ANTHROPIC = "anthropic", "Claude"
        OPENAI = "openai", "ChatGPT (OpenAI)"
        OLLAMA = "ollama", "Local model (Ollama)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey(
        "accounts.Tenant", on_delete=models.CASCADE, related_name="ai_providers"
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    model = models.CharField(max_length=100)
    # Encrypted with accounts.secret_box. Never sent back to the browser.
    sealed_key = models.TextField(blank=True, default="")
    key_hint = models.CharField(max_length=8, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("tenant", "kind")
        ordering = ["kind"]

    def __str__(self):
        return f"{self.tenant} - {self.get_kind_display()}"
