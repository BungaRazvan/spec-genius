"""Comparable, hashable views of a contract's content."""

import hashlib
import json

from contracts.models import Contract
from contracts.services.versioning import (
    FIELD_ATTRIBUTES,
    KEY_ATTRIBUTES,
    RECORD_ATTRIBUTES,
)

CONTRACT_ATTRIBUTES = (
    "title",
    "description",
    "domain",
    "direction",
    "format",
    "encoding",
    "delivery_method",
    "filename_pattern",
    "format_config",
    "delivery_config",
)


def load(pk) -> Contract:
    """The contract with its whole tree, freshly read."""
    return (
        Contract.objects.select_related("tenant", "party", "team", "updated_by")
        .prefetch_related("schedules", "records__fields")
        .get(pk=pk)
    )


def digest(value) -> str:
    text = json.dumps(value, sort_keys=True, default=str)

    return hashlib.sha256(text.encode()).hexdigest()


def field_snapshot(field) -> dict:
    # Unset keys and links are left out, so hashes made before they existed still
    # match.
    return {
        name: getattr(field, name)
        for name in FIELD_ATTRIBUTES
        if name not in KEY_ATTRIBUTES or getattr(field, name)
    }


def record_snapshot(record) -> dict:
    return {
        **{name: getattr(record, name) for name in RECORD_ATTRIBUTES},
        "fields": [
            {"lineage_id": str(field.lineage_id), **field_snapshot(field)}
            for field in record.fields.all()
        ],
    }


def content_hash(contract: Contract) -> str:
    """Changes whenever anything a sign-off covers changes."""
    contract = load(contract.pk)

    return digest(
        {
            **{name: getattr(contract, name) for name in CONTRACT_ATTRIBUTES},
            "party": contract.party_id,
            "schedules": [
                [
                    item.name,
                    item.cadence,
                    item.timezone,
                    item.cron_expression,
                    item.schedule_config,
                    item.is_active,
                ]
                for item in contract.schedules.all()
            ],
            "records": [
                {"lineage_id": str(record.lineage_id), **record_snapshot(record)}
                for record in contract.records.all()
            ],
        }
    )
