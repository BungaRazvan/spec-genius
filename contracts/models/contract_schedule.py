import uuid

from django.db import models


class ContractSchedule(models.Model):

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["contract", "is_active"]),
        ]

    class Cadence(models.TextChoices):
        MANUAL = "manual", "Manual / On-Demand"
        HOURLY = "hourly", "Hourly"
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        CRON = "cron", "Custom Cron"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    contract = models.ForeignKey(
        "contracts.Contract", on_delete=models.CASCADE, related_name="schedules"
    )
    name = models.CharField(max_length=255, default="Default Schedule")
    cadence = models.CharField(
        max_length=20, choices=Cadence.choices, default=Cadence.MANUAL
    )
    timezone = models.CharField(max_length=255, default="UTC")
    # Optional cron expression or time-of-day / day-of-week details
    cron_expression = models.CharField(max_length=255, blank=True)
    # e.g. {"time": "06:00", "days_of_week": ["mon", "tue", "wed", "thu", "fri"], "sla_minutes": 60}
    schedule_config = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.contract.title} - {self.get_cadence_display()}"
