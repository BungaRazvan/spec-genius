"""The field rules, shared by the sample generator and the file validator.

A value's source decides how strict typing is:
    "text"  delimited files, where everything is a string
    "xlsx"  spreadsheet cells, typed or typed as text
    "json"  JSON values, which must already have the right type
"""

import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Optional

from contracts.services.file_layout import Column

# Patterns are written by tenants and Python's regex engine has no timeout,
# so both sides of a match are kept short.
MAX_PATTERN_LENGTH = 200
MAX_VALUE_LENGTH = 2000

BOOLEANS = {"true", "false", "1", "0", "yes", "no"}

_DATE_TOKENS = {
    "YYYY": ("%Y", r"\d{4}"),
    "YY": ("%y", r"\d{2}"),
    "MM": ("%m", r"\d{2}"),
    "DD": ("%d", r"\d{2}"),
    "HH": ("%H", r"\d{2}"),
    "mm": ("%M", r"\d{2}"),
    "ss": ("%S", r"\d{2}"),
    "Z": ("%z", r"(?:Z|[+-]\d{2}:?\d{2})"),
}
_DATE_TOKEN_RE = re.compile("|".join(_DATE_TOKENS))


def date_format(column: Column) -> Optional[str]:
    """The declared format, or None for ISO 8601 date-times."""
    declared = column.rules.get("format")

    if declared:
        return str(declared)

    return "YYYY-MM-DD" if column.field_type == "date" else None


def to_strftime(declared: str) -> str:
    if "%" in declared:
        return declared

    return _DATE_TOKEN_RE.sub(lambda match: _DATE_TOKENS[match[0]][0], declared)


def _parses_as_date(text: str, declared: Optional[str]) -> bool:
    try:
        if declared is None:
            if "T" not in text and " " not in text:
                return False

            datetime.fromisoformat(text.replace("Z", "+00:00"))
            return True

        if "%" not in declared:
            shape, last = "", 0

            for match in _DATE_TOKEN_RE.finditer(declared):
                shape += re.escape(declared[last : match.start()])
                shape += _DATE_TOKENS[match[0]][1]
                last = match.end()

            if not re.fullmatch(shape + re.escape(declared[last:]), text):
                return False

        datetime.strptime(text, to_strftime(declared))
        return True
    except (ValueError, re.error):
        return False


def _number(value: Any) -> Optional[Decimal]:
    try:
        number = Decimal(str(value).strip())
    except InvalidOperation:
        return None

    return number if number.is_finite() else None


def _check_type(column: Column, value: Any, source: str) -> Optional[str]:
    kind = column.field_type
    typed_json = source == "json"

    if kind in ("integer", "decimal"):
        if isinstance(value, bool) or (typed_json and isinstance(value, str)):
            return "must be a number"

        number = _number(value)

        if number is None:
            return "must be a number"

        if kind == "integer" and number != number.to_integral_value():
            return "must be a whole number"

        for key, broken, word in (
            ("min", lambda limit: number < limit, "at least"),
            ("max", lambda limit: number > limit, "at most"),
        ):
            limit = column.rules.get(key)
            limit = None if limit is None else _number(limit)

            if limit is not None and broken(limit):
                return f"must be {word} {limit}"

        return None

    if kind == "boolean":
        if isinstance(value, bool):
            return None

        if typed_json or str(value).strip().lower() not in BOOLEANS:
            return "must be true or false"

        return None

    if kind in ("date", "datetime"):
        if source == "xlsx" and isinstance(value, (date, datetime)):
            return None

        declared = date_format(column)

        if not isinstance(value, str) or not _parses_as_date(value, declared):
            return f"must be a date in the format {declared or 'ISO 8601'}"

        return None

    if typed_json and not isinstance(value, str) and kind == "string":
        return "must be text"

    return None


def is_empty(value: Any) -> bool:
    return value is None or (isinstance(value, str) and value == "")


def check_value(column: Column, value: Any, source: str = "text") -> Optional[str]:
    """Why the value breaks the column's rules, or None when it is fine."""
    if is_empty(value):
        # In JSON an empty string is a value; only null is empty.
        if source == "json" and value == "":
            pass
        else:
            return None if column.nullable else "must not be empty"

    if isinstance(value, (dict, list)):
        return "must be a single value"

    text = str(value).lower() if isinstance(value, bool) else str(value)

    if len(text) > MAX_VALUE_LENGTH:
        return f"is longer than {MAX_VALUE_LENGTH} characters"

    problem = _check_type(column, value, source)

    if problem:
        return problem

    allowed = column.rules.get("allowed_values")

    if allowed:
        if text not in [str(item) for item in allowed]:
            return "is not one of the allowed values"

        return None

    max_length = _number(column.rules.get("max_length"))

    if max_length is not None and len(text) > max_length:
        return f"must be at most {max_length} characters"

    min_length = _number(column.rules.get("min_length"))

    if min_length is not None and len(text) < min_length:
        return f"must be at least {min_length} characters"

    pattern = column.rules.get("pattern")

    if pattern:
        if len(str(pattern)) > MAX_PATTERN_LENGTH:
            return "cannot be checked: the contract's pattern is too long"

        try:
            if not re.fullmatch(str(pattern), text):
                return "does not match the required pattern"
        except re.error:
            return "cannot be checked: the contract's pattern is not valid"

    return None
