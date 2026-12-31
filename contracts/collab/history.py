"""What changed during a live session, who did it, and undoing one change."""

from django.db import transaction
from rest_framework.exceptions import ValidationError

from contracts.models import CollabSession
from contracts.services import proposals
from contracts.services.snapshots import load
from contracts.services.versioning import (
    DATA_MODEL_SCOPES,
    DELIVERY_PROFILE_SCOPES,
    WORKFLOW_SCOPES,
    _build_contract_diff,
)

# Changes to the contract itself that the merge code does not already cover.
EXTRA_SCOPES = {"title_renamed": "title", "delivery_method": "delivery_method"}
MIRRORED = {
    "record_added": "record_removed",
    "record_removed": "record_added",
    "field_added": "field_removed",
    "field_removed": "field_added",
}
ORDER_SCOPES = ("record_order", "field_order")


def _diff(before, after) -> list[dict]:
    # The data model and workflow are not edited in a live session, and have
    # permissions of their own.
    hidden = (*DATA_MODEL_SCOPES, *WORKFLOW_SCOPES, *DELIVERY_PROFILE_SCOPES)

    return [
        change
        for change in _build_contract_diff(before, after, strict_lineage=True)[
            "changes"
        ]
        if change["scope"] not in hidden
    ]


def _rows(*contracts) -> dict:
    """Every row id an item has had, by lineage."""
    ids = {}

    for contract in contracts:
        for record in contract.records.all():
            ids.setdefault(str(record.lineage_id), set()).add(str(record.id))

            for field in record.fields.all():
                ids.setdefault(str(field.lineage_id), set()).add(str(field.id))

    return ids


def _author(change: dict, log: list, ids: dict):
    """The latest logged edit of the thing this change describes."""
    scope = change["scope"]
    group, lineage = "meta", None

    if change["field_lineage"]:
        group, lineage = "fields", change["field_lineage"]
    elif change["record_lineage"]:
        group, lineage = "records", change["record_lineage"]

    if scope in ORDER_SCOPES:
        attribute = "order"
        group = "records" if scope == "record_order" else "fields"
        targets = None
    else:
        names = {
            **proposals.RECORD_SCOPES,
            **proposals.FIELD_SCOPES,
            **EXTRA_SCOPES,
        }
        attribute = "*" if scope in MIRRORED else names.get(scope, scope)
        targets = (
            {"meta"}
            if group == "meta"
            else {f"{group}:{key}" for key in {lineage, *ids.get(lineage, ())}}
        )

    for entry in log:
        matches = (
            entry.target.startswith(group)
            if targets is None
            else entry.target in targets
        )

        if matches and entry.attribute == attribute:
            return entry

    return None


def changes(session: CollabSession) -> list[dict]:
    base, draft = load(session.base_id), load(session.review.contract_id)
    log = list(session.changes.select_related("user").order_by("-changed_at"))
    ids = _rows(base, draft)
    result = []

    for change in _diff(base, draft):
        entry = _author(change, log, ids)
        old_value, new_value = change["old_value"], change["new_value"]

        if change["scope"] in ("field_added", "record_added"):
            new_value = proposals._value(draft, change)
        elif change["scope"] in ("field_removed", "record_removed"):
            old_value = proposals._value(base, change)

        result.append(
            {
                **{
                    key: change[key]
                    for key in (
                        "key",
                        "scope",
                        "impact",
                        "summary",
                        "record_name",
                        "field_name",
                        "record_lineage",
                        "field_lineage",
                    )
                },
                "old_value": proposals._without_keys(old_value),
                "new_value": proposals._without_keys(new_value),
                "author": entry.user.name if entry and entry.user else None,
                "from_client": bool(entry and entry.side == "client"),
                "can_revert": change["scope"] != "schedules",
            }
        )

    return result


@transaction.atomic
def revert(session: CollabSession, key: str, user) -> None:
    """Puts one thing back to how it was when the session started."""
    base, draft = load(session.base_id), load(session.review.contract_id)
    change = next((item for item in _diff(base, draft) if item["key"] == key), None)

    if not change or change["scope"] == "schedules":
        raise ValidationError({"detail": "That change can no longer be undone."})

    scope = MIRRORED.get(change["scope"], change["scope"])
    reverse = next(
        (
            item
            for item in _diff(draft, base)
            if item["scope"] == scope
            and item["record_lineage"] == change["record_lineage"]
            and item["field_lineage"] == change["field_lineage"]
        ),
        None,
    )

    if not reverse:
        raise ValidationError({"detail": "That change can no longer be undone."})

    if scope in EXTRA_SCOPES:
        setattr(draft, EXTRA_SCOPES[scope], getattr(base, EXTRA_SCOPES[scope]))
    else:
        if scope in proposals.CONTRACT_SCOPES:
            value = getattr(base, scope)
        elif scope in ("record_order", "field_order"):
            value = None
        else:
            value = proposals._value(base, reverse)

        proposals._apply(draft, base, reverse, value)

    draft.updated_by = user
    draft.revision += 1
    draft.save()
