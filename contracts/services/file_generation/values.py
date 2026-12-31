"""Produces one value for a column, valid or deliberately broken."""

import random
import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Optional

from faker import Faker

from contracts.services.field_rules import check_value, date_format, to_strftime
from contracts.services.file_generation.guess import guess_source, words
from contracts.services.file_generation.patterns import from_pattern
from contracts.services.file_layout import Column

# `sample_config.provider` is tenant input, so only these Faker methods run.
FAKER_PROVIDERS = {
    "address",
    "bban",
    "city",
    "company",
    "country",
    "country_code",
    "currency_code",
    "email",
    "first_name",
    "iban",
    "ipv4",
    "job",
    "last_name",
    "name",
    "phone_number",
    "postcode",
    "sentence",
    "street_address",
    "swift",
    "url",
    "user_name",
    "uuid4",
}

def wants_ai(column: Column) -> bool:
    """Text fields that nothing else decides."""
    config = column.sample_config

    return (
        column.field_type == "string"
        and "fixed_value" not in config
        and not column.rules.get("allowed_values")
        and not config.get("template")
        and config.get("provider") in (None, "", "ai")
    )


# A name can be longer than the column allows, so a few are tried.
ATTEMPTS = 20


def _limits(column: Column) -> tuple[int, Optional[int]]:
    low = column.rules.get("min_length")
    high = column.rules.get("max_length")

    return int(low or 0), None if high in (None, "") else int(high)


def _fake(method: str, column: Column, fake: Faker) -> str:
    """A Faker value, fitted to the column's length rules where possible."""
    low, high = _limits(column)

    for _ in range(ATTEMPTS):
        if method.startswith("digits:"):
            text = fake.numerify(method.removeprefix("digits:"))
        else:
            text = str(getattr(fake, method)()).replace("\n", ", ")

        if low <= len(text) and (high is None or len(text) <= high):
            return text

    return text[:high] if high is not None else text


def _like_example(example: str, rng: random.Random) -> str:
    """"INV-0042" -> another reference of the same shape."""
    return re.sub(r"\d", lambda _: str(rng.randint(0, 9)), example)


def _words(column: Column, fake: Faker) -> str:
    low, high = _limits(column)
    text = fake.word()

    while len(text) < low:
        text += f" {fake.word()}"

    return text if high is None else text[:high]


def _matching(column: Column, rng: random.Random) -> Optional[str]:
    """A value made from the pattern that also passes the other rules."""
    pattern = str(column.rules["pattern"])

    for _ in range(ATTEMPTS):
        value = from_pattern(pattern, rng)

        if value and check_value(column, value) is None:
            return value

    return None


def _bounds(column: Column, default_low: str, default_span: str):
    low = column.rules.get("min")
    high = column.rules.get("max")

    if low is None:
        low = default_low if high is None else Decimal(str(high)) - Decimal(default_span)

    low = Decimal(str(low))
    high = low + Decimal(default_span) if high is None else Decimal(str(high))

    return low, max(low, high)


def _date(column: Column, rng: random.Random) -> str:
    parts = set(words(column.name))
    start, years = 2026, 1

    if parts & {"birth", "dob", "birthday", "birthdate"}:
        start, years = 1945, 62
    elif parts & {"expiry", "expires", "expiration", "due"}:
        start, years = 2027, 3

    moment = datetime(start, 1, 1, tzinfo=timezone.utc) + timedelta(
        seconds=rng.randint(0, years * 365 * 86400 - 1)
    )
    declared = date_format(column)

    if declared is None:
        return moment.strftime("%Y-%m-%dT%H:%M:%SZ")

    text = moment.strftime(to_strftime(declared))

    return text.replace("+0000", "Z") if declared.endswith("Z") else text


def _from_type(column: Column, rng: random.Random, fake: Faker) -> Any:
    kind = column.field_type
    example = column.sample_config.get("value")

    if kind == "integer":
        parts = set(words(column.name))
        usual = ("1", "999")

        if "age" in parts:
            usual = ("18", "72")
        elif "year" in parts:
            usual = ("2000", "26")
        elif parts & {"quantity", "qty", "count"}:
            usual = ("1", "19")

        low, high = _bounds(column, *usual)
        low, high = int(low.to_integral_value("ROUND_CEILING")), int(high)

        return rng.randint(low, max(low, high))

    if kind == "decimal":
        low, high = _bounds(column, "10.00", "990.00")
        cents = rng.randint(
            int((low * 100).to_integral_value("ROUND_CEILING")),
            max(int(low * 100), int(high * 100)),
        )

        return Decimal(cents) / 100

    if kind == "boolean":
        return rng.choice([True, False])

    if kind in ("date", "datetime"):
        return _date(column, rng)

    if example not in (None, ""):
        varied = _like_example(str(example), rng)

        return varied if check_value(column, varied) is None else str(example)

    return _words(column, fake)


def _configured(column: Column, rng: random.Random, fake: Faker) -> Any:
    config = column.sample_config

    if "fixed_value" in config:
        return config["fixed_value"]

    allowed = column.rules.get("allowed_values")

    if allowed:
        return rng.choice(allowed)

    if config.get("template"):
        return fake.bothify(str(config["template"])[:200])

    if config.get("provider") in FAKER_PROVIDERS:
        return _fake(config["provider"], column, fake)

    keep_example = config.get("provider") == "example"

    if keep_example and config.get("value") not in (None, ""):
        return config["value"]

    if column.field_type == "string" and not keep_example:
        guess = guess_source(column.name)

        if guess:
            value = _fake(guess, column, fake)

            # A pattern or other rule can rule the guess out.
            if check_value(column, value) is None:
                return value

    if column.rules.get("pattern"):
        made = _matching(column, rng)

        return made if made is not None else str(config.get("value") or "")

    return _from_type(column, rng, fake)


def valid_value(
    column: Column, rng: random.Random, fake: Faker, source: str
) -> tuple[Any, Optional[str]]:
    """Returns (value, warning)."""
    try:
        value = _configured(column, rng, fake)
    except (ArithmeticError, TypeError, ValueError):
        value = ""

    if check_value(column, value, source) is None and value != "":
        return value, None

    return value, (
        f"No valid value could be made for '{column.name}'. "
        "Add an example value that follows its rules."
    )


def invalid_value(column: Column, source: str) -> tuple[bool, Any]:
    """Returns (found, value) with a value that the column's rules reject."""
    candidates: list[Any] = []

    if not column.nullable:
        candidates.append(None if source == "json" else "")

    if column.field_type in ("integer", "decimal"):
        candidates.append("NOT_A_NUMBER")

        for key, step in (("max", 1), ("min", -1)):
            if column.rules.get(key) is not None:
                candidates.append(float(column.rules[key]) + step)

    if column.field_type in ("date", "datetime"):
        candidates.append("99/99/9999")

    if column.field_type == "boolean":
        candidates.append("maybe")

    candidates.append("__INVALID_VALUE__")

    if column.field_type == "string" and source == "json":
        candidates.append(12345)

    for candidate in candidates:
        if check_value(column, candidate, source) is not None:
            return True, candidate

    return False, None
