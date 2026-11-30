import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.text import slugify
from django.conf import settings
from django.utils import timezone


class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=255, blank=True)

    is_demo_user = models.BooleanField(default=False)
    is_defunct = models.BooleanField(default=False)
    can_login = models.BooleanField(default=True)

    defunct_at = models.DateTimeField(null=True, blank=True)
    defunct_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="defunct_users",
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def save(self, *args, **kwargs):
        if not self.username and self.email:
            base = slugify(self.email.split("@")[0])[:30] or "user"
            self.username = f"{base}_{uuid.uuid4().hex[:6]}"

        if not self.name:
            full = self.get_full_name().strip()
            self.name = full or (self.email.split("@")[0] if self.email else "")

        if self.is_defunct:
            self.can_login = False

            if self.defunct_at is None:
                self.defunct_at = timezone.now()

        elif self.defunct_at is not None or self.defunct_by_id is not None:
            self.defunct_at = None
            self.defunct_by = None

        super().save(*args, **kwargs)
