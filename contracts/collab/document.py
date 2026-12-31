"""A contract as a Yjs document, and back.

Each document has three maps: `meta`, `records` and `fields`, the last two
keyed by row id. Text people type together is a Y.Text; everything else is a
plain value where the last write wins.
"""

import codecs
import json
import uuid

from pycrdt import Array, Doc, Map, Text

from contracts.models import CollabDocument, Contract, ContractField
from contracts.services.field_rules import MAX_PATTERN_LENGTH

SHARED = CollabDocument.Channel.SHARED
INTERNAL = CollabDocument.Channel.INTERNAL
GROUPS = ("meta", "records", "fields")

MAX_RECORDS = 50
MAX_FIELDS = 2000
MAX_JSON_LENGTH = 10_000
MAX_SCHEDULES = 20
MAX_STATE_BYTES = 4 * 1024 * 1024


class Rejected(Exception):
    """An update that must not be stored or passed on."""


def _text(limit):
    def check(value):
        return isinstance(value, str) and len(value) <= limit

    return ("text", check, "")


def _value(check, default):
    return ("value", check, default)


def _json(kind, default):
    def check(value):
        return isinstance(value, kind) and len(json.dumps(value)) <= MAX_JSON_LENGTH

    return _value(check, default)


def _choice(choices, default):
    return _value(lambda value: value in choices, default)


def is_uuid(value) -> bool:
    try:
        return str(uuid.UUID(value)) == value
    except (TypeError, ValueError, AttributeError):
        return False


def is_encoding(value) -> bool:
    try:
        codecs.lookup(value)
    except (LookupError, TypeError, ValueError):
        return False

    return True


def _boolean(default):
    return _value(lambda value: isinstance(value, bool), default)


ORDER = _value(
    lambda value: isinstance(value, int) and 0 <= value <= 100_000,
    0,
)
LINEAGE = _value(lambda value: value is None or is_uuid(value), None)

SCHEMA = {
    SHARED: {
        "meta": {
            "title": _text(255),
            "description": _text(20_000),
            "filename_pattern": _text(255),
            "format": _choice(Contract.Format.values, Contract.Format.CSV),
            # Typed by hand, so checked when written back rather than here.
            "encoding": _value(
                lambda value: isinstance(value, str) and len(value) <= 50, "utf-8"
            ),
            "delivery_method": _choice(
                Contract.DeliveryMethod.values,
                Contract.DeliveryMethod.MANUAL_UPLOAD,
            ),
            "format_config": _json(dict, {}),
        },
        "records": {
            "name": _text(255),
            "description": _text(20_000),
            "order": ORDER,
            "format_settings": _json(dict, {}),
            "rules": _json(list, []),
            "lineage_id": LINEAGE,
        },
        "fields": {
            "record": _value(is_uuid, None),
            "order": ORDER,
            "name": _text(255),
            "target_name": _text(255),
            "field_type": _choice(ContractField.FieldType.values, "string"),
            "required": _boolean(False),
            "nullable": _boolean(True),
            "business_note": _text(20_000),
            "validation_rules": _json(dict, {}),
            "sample_config": _json(dict, {}),
            "is_deprecated": _boolean(False),
            "lineage_id": LINEAGE,
        },
    },
    INTERNAL: {
        "meta": {
            "party": _value(lambda value: value is None or is_uuid(value), None),
            "schedules": _value(
                lambda value: isinstance(value, list)
                and len(value) <= MAX_SCHEDULES
                and all(
                    isinstance(item, dict) and is_uuid(item.get("id")) for item in value
                )
                and len(json.dumps(value)) <= MAX_JSON_LENGTH,
                [],
            ),
        },
        "records": {},
        "fields": {
            "technical_note": _text(20_000),
            "sensitivity": _choice(ContractField.Sensitivity.values, "none"),
        },
    },
}


def plain(value):
    """Yjs numbers are floats; whole ones go back to being integers."""
    if isinstance(value, float) and value.is_integer():
        return int(value)

    if isinstance(value, dict):
        return {key: plain(item) for key, item in value.items()}

    if isinstance(value, list):
        return [plain(item) for item in value]

    return value


def load(state: bytes | None = None) -> Doc:
    doc = Doc()

    if state:
        doc.apply_update(bytes(state))

    return doc


def _root(doc: Doc, name: str) -> Map:
    return doc.get(name, type=Map)


def _read_entry(entry, schema: dict) -> dict:
    if not isinstance(entry, Map):
        raise Rejected("Unexpected shape.")

    result = {}

    for key in entry.keys():
        if key not in schema:
            raise Rejected(f"Unknown setting “{key}”.")

        value = entry[key]

        if isinstance(value, Text) and schema[key][0] == "text":
            value = str(value)
        elif isinstance(value, (Map, Array, Text, Doc)):
            raise Rejected("Unexpected shape.")

        result[key] = plain(value)

    return result


def read(doc: Doc, channel: str) -> dict:
    """The document as plain dicts. Raises Rejected if it is not one of ours."""
    if set(doc.keys()) - set(GROUPS):
        raise Rejected("Unexpected shape.")

    schema = SCHEMA[channel]

    return {
        "meta": _read_entry(_root(doc, "meta"), schema["meta"]),
        **{
            group: {
                key: _read_entry(_root(doc, group)[key], schema[group])
                for key in _root(doc, group).keys()
            }
            for group in ("records", "fields")
        },
    }


def _write_entry(entry: Map, values: dict, schema: dict) -> None:
    for key, value in values.items():
        current = entry.get(key)

        if schema[key][0] == "text":
            if not isinstance(current, Text):
                entry[key] = Text(value)
            elif str(current) != value:
                current.clear()
                current += value
        elif key not in entry.keys() or plain(current) != value:
            entry[key] = value


def write(doc: Doc, channel: str, content: dict) -> None:
    """Makes the document say what `content` says, touching only what differs."""
    schema = SCHEMA[channel]

    with doc.transaction():
        _write_entry(_root(doc, "meta"), content["meta"], schema["meta"])

        for group in ("records", "fields"):
            root = _root(doc, group)

            # The team's settings outlive a removed row, so undo restores them.
            if channel == SHARED:
                for key in list(root.keys()):
                    if key not in content[group]:
                        del root[key]

            for key, values in content[group].items():
                if key not in root.keys():
                    root[key] = Map()

                _write_entry(root[key], values, schema[group])


def from_rows(contract: Contract, channel: str) -> dict:
    """What a document should hold, read from the contract's rows."""
    records = list(contract.records.all())

    if channel == INTERNAL:
        return {
            "meta": {
                "party": str(contract.party_id) if contract.party_id else None,
                "schedules": [
                    {
                        "id": str(item.id),
                        "name": item.name,
                        "cadence": item.cadence,
                        "timezone": item.timezone,
                        "cron_expression": item.cron_expression,
                        "schedule_config": item.schedule_config,
                        "is_active": item.is_active,
                    }
                    for item in contract.schedules.all()
                ],
            },
            "records": {},
            "fields": {
                str(field.id): {
                    "technical_note": field.technical_note,
                    "sensitivity": field.sensitivity,
                }
                for record in records
                for field in record.fields.all()
            },
        }

    return {
        "meta": {key: getattr(contract, key) for key in SCHEMA[SHARED]["meta"]},
        "records": {
            str(record.id): {
                **{
                    key: getattr(record, key)
                    for key in SCHEMA[SHARED]["records"]
                    if key != "lineage_id"
                },
                "lineage_id": str(record.lineage_id),
            }
            for record in records
        },
        "fields": {
            str(field.id): {
                **{
                    key: getattr(field, key)
                    for key in SCHEMA[SHARED]["fields"]
                    if key not in ("record", "lineage_id")
                },
                "record": str(record.id),
                "lineage_id": str(field.lineage_id),
            }
            for record in records
            for field in record.fields.all()
        },
    }


def changed(before: dict, after: dict):
    """(target, attribute) for every difference between two readings."""
    for attr in {*before["meta"], *after["meta"]}:
        if before["meta"].get(attr) != after["meta"].get(attr):
            yield "meta", attr

    for group in ("records", "fields"):
        for key in {*before[group], *after[group]}:
            old, new = before[group].get(key), after[group].get(key)

            if old is None or new is None:
                yield f"{group}:{key}", "*"
                continue

            for attr in {*old, *new}:
                if old.get(attr) != new.get(attr):
                    yield f"{group}:{key}", attr


def check_values(channel: str, before: dict, after: dict) -> None:
    """Checks only what the update touched, so older data is left alone."""
    schema = SCHEMA[channel]

    for target, attr in changed(before, after):
        group, _, key = target.partition(":")
        entry = after[group] if group == "meta" else after[group].get(key)

        if entry is None:
            continue

        if group != "meta" and not is_uuid(key):
            raise Rejected("Unexpected identifier.")

        for name in entry if attr == "*" else [attr]:
            if name not in entry or not schema[group][name][1](entry[name]):
                raise Rejected(f"That value for “{name}” is not allowed.")

        rules = entry.get("validation_rules")

        if rules and len(str(rules.get("pattern") or "")) > MAX_PATTERN_LENGTH:
            raise Rejected("The pattern is too long.")

    if channel != SHARED:
        return

    if len(after["records"]) > max(MAX_RECORDS, len(before["records"])):
        raise Rejected("Too many records.")

    if len(after["fields"]) > max(MAX_FIELDS, len(before["fields"])):
        raise Rejected("Too many fields.")

    if before["records"] and not after["records"]:
        raise Rejected("A contract needs at least one record.")

    for group in ("records", "fields"):
        lineages = [
            item.get("lineage_id")
            for item in after[group].values()
            if item.get("lineage_id")
        ]

        if len(lineages) != len(set(lineages)):
            raise Rejected("Two items cannot share one history.")

        for key, item in after[group].items():
            old = before[group].get(key)

            if old and old.get("lineage_id") != item.get("lineage_id"):
                raise Rejected("An item's history cannot be changed.")


# What a client may change on the contract itself.
CLIENT_META = {"description", "format", "encoding", "format_config"}


def check_client(before: dict, after: dict, base_patterns: dict) -> None:
    """Keeps a client from writing anything only the team may.

    Python's regex engine has no timeout, so a pattern from outside the
    workspace must never reach the draft, where the team's file test runs it.
    """
    for target, attr in changed(before, after):
        if target == "meta" and attr not in CLIENT_META:
            raise Rejected("Only your contact's team can change that.")

    for key, field in after["fields"].items():
        pattern = (field.get("validation_rules") or {}).get("pattern")

        if not pattern:
            continue

        old = before["fields"].get(key)
        agreed = (old.get("validation_rules") or {}).get("pattern") if old else None

        if pattern not in (agreed, base_patterns.get(field.get("lineage_id"))):
            raise Rejected("Only the team can change patterns.")
