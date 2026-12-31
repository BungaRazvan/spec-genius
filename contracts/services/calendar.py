"""
When deliveries are expected, worked out from the contracts' schedules. Nothing
here records whether a file actually arrived.
"""

import calendar
import re
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from croniter import CroniterError, croniter

from contracts.models import ContractSchedule

Cadence = ContractSchedule.Cadence
WEEKDAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
MAX_DAYS = 31
# More than hourly for a whole month.
MAX_RUNS = 1500
# Across one response, so it stays a sensible size.
MAX_ENTRIES = 3000
TIME = re.compile(r"([01]\d|2[0-3]):([0-5]\d)")


class Incomplete(Exception):
    """Why a schedule cannot be placed on the calendar."""


def zone(name: str) -> ZoneInfo | None:
    try:
        return ZoneInfo(name)
    except Exception:
        # Unknown names raise several kinds of error, depending on their shape.
        return None


def _time(config: dict) -> time:
    match = TIME.fullmatch(str(config.get("time") or ""))

    if not match:
        raise Incomplete("No time of day is set.")

    return time(int(match[1]), int(match[2]))


def _weekdays(config: dict) -> set[int]:
    value = config.get("days_of_week")

    if not isinstance(value, list):
        return set()

    return {WEEKDAYS.index(day) for day in value if day in WEEKDAYS}


def _dates(first: date, last: date):
    while first <= last:
        yield first
        first += timedelta(days=1)


def _cron(expression: str, tz: ZoneInfo, start: datetime, end: datetime):
    if len(expression.split()) != 5 or not croniter.is_valid(expression):
        raise Incomplete("The cron expression is not valid.")

    runs = croniter(expression, (start - timedelta(seconds=1)).astimezone(tz))
    found = []

    while True:
        try:
            run = runs.get_next(datetime)
        except CroniterError:
            raise Incomplete("The cron expression never matches a date.")

        if run >= end:
            return found

        found.append(run.astimezone(timezone.utc))

        if len(found) > MAX_RUNS:
            raise Incomplete("This runs too often to list.")


def occurrences(schedule, start: datetime, end: datetime) -> list[datetime]:
    """UTC times in [start, end) at which this schedule expects a delivery."""
    tz = zone(schedule.timezone)

    if not tz:
        raise Incomplete(f"Unknown timezone: {schedule.timezone or '(empty)'}.")

    config = schedule.schedule_config
    config = config if isinstance(config, dict) else {}

    if schedule.cadence == Cadence.CRON:
        return _cron(schedule.cron_expression.strip(), tz, start, end)

    if schedule.cadence == Cadence.HOURLY:
        match = TIME.fullmatch(str(config.get("time") or ""))
        run = start.replace(minute=int(match[2]) if match else 0)
        found = []

        while run < end:
            if run >= start:
                found.append(run)
            run += timedelta(hours=1)

        return found

    at = _time(config)
    days = _weekdays(config)
    month_day = None

    if schedule.cadence == Cadence.WEEKLY and not days:
        raise Incomplete("No weekday is chosen.")

    if schedule.cadence == Cadence.MONTHLY:
        month_day = config.get("day_of_month")

        if type(month_day) is not int or not 1 <= month_day <= 31:
            raise Incomplete("No day of the month is chosen.")

    found = []
    # A day either side, as the schedule's date can differ from the viewer's.
    first = start.astimezone(tz).date() - timedelta(days=1)
    last = end.astimezone(tz).date() + timedelta(days=1)

    for day in _dates(first, last):
        if month_day:
            # The 31st means the last day of a shorter month.
            if day.day != min(month_day, calendar.monthrange(day.year, day.month)[1]):
                continue
        elif days and day.weekday() not in days:
            continue

        run = datetime.combine(day, at, tzinfo=tz).astimezone(timezone.utc)

        if start <= run < end:
            found.append(run)

    return found


def build(
    contracts, first: date, days: int, tz: ZoneInfo, *, show_profiles: bool
) -> dict:
    """Deliveries grouped by the viewer's days, one entry per schedule per day."""
    start = datetime.combine(first, time(), tzinfo=tz).astimezone(timezone.utc)
    end = datetime.combine(
        first + timedelta(days=days), time(), tzinfo=tz
    ).astimezone(timezone.utc)
    grouped: dict[str, list] = {}
    incomplete = []
    entries = 0
    truncated = False

    for contract in contracts:
        base = {
            "contract_id": str(contract.id),
            "title": contract.title,
            "version": contract.version,
            "status": contract.status,
            "party_id": str(contract.party_id) if contract.party_id else None,
            "party_name": contract.party.name if contract.party else None,
            "direction": contract.direction,
            "method": contract.delivery_method,
            "profile_name": (
                contract.delivery_config.get("profile_name") if show_profiles else None
            ),
        }

        for schedule in contract.schedules.all():
            # On-demand deliveries are not expected at any particular time.
            if not schedule.is_active or schedule.cadence == Cadence.MANUAL:
                continue

            try:
                runs = occurrences(schedule, start, end)
            except Incomplete as exc:
                incomplete.append(
                    {**base, "schedule_name": schedule.name, "problem": str(exc)}
                )
                continue

            by_day: dict[str, list[datetime]] = {}

            for run in runs:
                by_day.setdefault(run.astimezone(tz).date().isoformat(), []).append(run)

            for day, times in by_day.items():
                if entries >= MAX_ENTRIES:
                    truncated = True
                    break

                entries += 1
                grouped.setdefault(day, []).append(
                    {
                        **base,
                        "schedule_id": str(schedule.id),
                        "schedule_name": schedule.name,
                        "schedule_timezone": schedule.timezone,
                        "at": times[0].isoformat(),
                        "until": times[-1].isoformat(),
                        "count": len(times),
                    }
                )

    return {
        "days": [
            {
                "date": day,
                "deliveries": sorted(
                    grouped[day], key=lambda item: (item["at"], item["title"])
                ),
            }
            for day in sorted(grouped)
        ],
        "incomplete": incomplete,
        "truncated": truncated,
    }
