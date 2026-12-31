"""A client's own version of a draft, and merging its changes back."""

import uuid

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from contracts.models import (
    ChangeDecision,
    Contract,
    ContractField,
    ContractRecord,
    Proposal,
)
from contracts.services.snapshots import (
    content_hash,
    digest,
    field_snapshot,
    load,
    record_snapshot,
)
from contracts.services.versioning import (
    KEY_ATTRIBUTES,
    RECORD_ATTRIBUTES,
    _build_contract_diff,
    duplicate_contract,
)

CONTRACT_SCOPES = (
    "description",
    "format",
    "encoding",
    "filename_pattern",
    "format_config",
)
RECORD_SCOPES = {
    "record_renamed": "name",
    "record_description": "description",
    "format_settings": "format_settings",
    "record_rules": "rules",
}
FIELD_SCOPES = {
    "field_renamed": "name",
    "target_name": "target_name",
    "field_type": "field_type",
    "required": "required",
    "nullable": "nullable",
    "validation_rules": "validation_rules",
    "is_deprecated": "is_deprecated",
    "business_note": "business_note",
    "sample_config": "sample_config",
}
# What a client is able to change. Anything else never leaves their version.
CLIENT_SCOPES = {
    *CONTRACT_SCOPES,
    *RECORD_SCOPES,
    *FIELD_SCOPES,
    "record_added",
    "record_removed",
    "record_order",
    "field_added",
    "field_removed",
    "field_order",
}
HIDDEN_FIELD_ATTRIBUTES = ("technical_note", "sensitivity", *KEY_ATTRIBUTES)


def current_proposal(review) -> Proposal | None:
    return review.proposals.exclude(status=Proposal.Status.RESOLVED).first()


def _raw_changes(proposal) -> list[dict]:
    changes = _build_contract_diff(
        load(proposal.base_id), load(proposal.copy_id), strict_lineage=True
    )["changes"]

    return [change for change in changes if change["scope"] in CLIENT_SCOPES]


@transaction.atomic
def start_proposal(review, user) -> Proposal:
    """The open proposal, or a new one made from the draft as it is now."""
    proposal = current_proposal(review)

    if proposal:
        # An untouched copy of an older draft is only confusing.
        stale = content_hash(proposal.base) != content_hash(review.contract)

        if not stale or _raw_changes(proposal):
            return proposal

        delete_proposal(proposal)

    draft = load(review.contract_id)

    def copy(kind):
        # A family of its own keeps it out of the version history.
        return duplicate_contract(
            draft,
            title=draft.title,
            version=draft.version,
            created_by=user,
            kind=kind,
            parent_version=draft,
        )

    return Proposal.objects.create(
        review=review,
        base=copy(Contract.Kind.BASE),
        copy=copy(Contract.Kind.PROPOSAL),
        created_by=user,
    )


@transaction.atomic
def delete_proposal(proposal) -> None:
    Contract.objects.filter(pk__in=[proposal.base_id, proposal.copy_id]).delete()


def _records(contract) -> dict:
    return {str(record.lineage_id): record for record in contract.records.all()}


def _fields(record) -> dict:
    return {str(field.lineage_id): field for field in record.fields.all()}


def _value(contract, change: dict, common: list | None = None):
    """What `contract` holds in the place a change touches."""
    scope = change["scope"]

    if scope in CONTRACT_SCOPES:
        return getattr(contract, scope)

    records = _records(contract)

    if scope == "record_order":
        return [lineage for lineage in records if lineage in common]

    record = records.get(change["record_lineage"])

    if scope in ("record_added", "record_removed"):
        return record_snapshot(record) if record else None

    if record is None:
        return None

    if scope in RECORD_SCOPES:
        return getattr(record, RECORD_SCOPES[scope])

    fields = _fields(record)

    if scope == "field_order":
        return [lineage for lineage in fields if lineage in common]

    field = fields.get(change["field_lineage"])

    if field is None:
        return None

    if scope in ("field_added", "field_removed"):
        return field_snapshot(field)

    return getattr(field, FIELD_SCOPES[scope])


def _values(base, theirs, ours, change: dict):
    common = None

    if change["scope"] == "record_order":
        common = set(_records(base)) & set(_records(theirs)) & set(_records(ours))
    elif change["scope"] == "field_order":
        sets = [
            set(_fields(records[change["record_lineage"]]))
            for records in (_records(base), _records(theirs), _records(ours))
            if change["record_lineage"] in records
        ]
        common = set.intersection(*sets)

    return tuple(_value(item, change, common) for item in (base, theirs, ours))


def _strip(value, names: tuple):
    if isinstance(value, dict):
        return {
            key: _strip(item, names) for key, item in value.items() if key not in names
        }

    if isinstance(value, list):
        return [_strip(item, names) for item in value]

    return value


def _without_hidden(value):
    return _strip(value, HIDDEN_FIELD_ATTRIBUTES)


def _without_keys(value):
    return _strip(value, KEY_ATTRIBUTES)


def list_changes(proposal) -> list[dict]:
    """The client's changes, each with where it stands against the draft."""
    base, theirs = load(proposal.base_id), load(proposal.copy_id)
    draft = load(proposal.review.contract_id)
    decisions = {item.key: item for item in proposal.decisions.all()}
    result = []

    for change in _raw_changes(proposal):
        before, after, now = _values(base, theirs, draft, change)
        value_hash = digest(after)
        decision = decisions.get(change["key"])

        if decision and decision.value_hash == value_hash:
            status = decision.decision
        elif now == after:
            status = "applied"
        elif now == before:
            status = "pending"
        else:
            status = "conflict"

        old_value, new_value = change["old_value"], change["new_value"]

        if change["scope"] in ("field_added", "record_added"):
            new_value = after
        elif change["scope"] in ("field_removed", "record_removed"):
            old_value = before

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
                "old_value": _without_hidden(old_value),
                "new_value": _without_hidden(new_value),
                "status": status,
                "value_hash": value_hash,
            }
        )

    return result


def is_open(change: dict) -> bool:
    return change["status"] in ("pending", "conflict")


def _claim_row(item: dict, known: dict) -> None:
    """Turns the client's lineage id into the row it means, or forgets it."""
    row = known.pop(str(item.pop("id", None)), None)

    if row:
        item["id"] = row.id


def own_row_ids(copy, records: list[dict]) -> list[dict]:
    """Rewrites a client's records so they can be synced onto their copy.

    Ids that match nothing belong to new items, so a client can never name a
    row outside their own version.
    """
    known = _records(load(copy.pk))

    for record in records:
        lineage = str(record.get("id"))
        fields = _fields(known[lineage]) if lineage in known else {}
        _claim_row(record, known)

        for field in record["fields"]:
            _claim_row(field, fields)

    return records


def submit(proposal) -> None:
    if not any(is_open(change) for change in list_changes(proposal)):
        raise ValidationError({"detail": "There are no changes to send."})

    proposal.status = Proposal.Status.SUBMITTED
    proposal.submitted_at = timezone.now()
    proposal.save(update_fields=["status", "submitted_at"])


def _reorder(items: list, wanted: list[str]) -> None:
    """Puts the `wanted` lineages in that order, leaving other items in place."""
    by_lineage = {str(item.lineage_id): item for item in items}
    queue = iter(wanted)
    ordered = [
        by_lineage[next(queue)] if str(item.lineage_id) in wanted else item
        for item in items
    ]

    for position, item in enumerate(ordered):
        if item.order != position:
            item.order = position
            item.save(update_fields=["order"])


def _reorder_like(items: list, theirs: list) -> None:
    """Follows the client's order for everything both versions have.

    That includes additions accepted earlier, not only what both started with.
    """
    ours = {str(item.lineage_id) for item in items}
    _reorder(
        items, [str(item.lineage_id) for item in theirs if str(item.lineage_id) in ours]
    )


def _create_field(record, source, order: int) -> ContractField:
    return ContractField.objects.create(
        record=record,
        lineage_id=source.lineage_id,
        order=order,
        **field_snapshot(source),
    )


def _add_field(record, theirs_record, lineage: str) -> None:
    """Adds the field after whichever of its neighbours the draft still has."""
    theirs = list(theirs_record.fields.all())
    source = next(item for item in theirs if str(item.lineage_id) == lineage)
    ours = list(record.fields.all())
    lineages = [str(item.lineage_id) for item in ours]
    position = 0

    for item in theirs[: theirs.index(source)]:
        if str(item.lineage_id) in lineages:
            position = lineages.index(str(item.lineage_id)) + 1

    ours.insert(position, _create_field(record, source, position))

    for index, item in enumerate(ours):
        ContractField.objects.filter(pk=item.pk).update(order=index)


def _apply(draft, theirs, change: dict, after) -> None:
    scope = change["scope"]

    if scope in CONTRACT_SCOPES:
        setattr(draft, scope, after)
        return

    records = _records(draft)

    if scope == "record_order":
        _reorder_like(list(draft.records.all()), list(theirs.records.all()))
        return

    lineage = change["record_lineage"]
    record = records.get(lineage)
    theirs_record = _records(theirs).get(lineage)

    if scope == "record_removed":
        if record:
            if len(records) == 1:
                raise ValidationError(
                    {"detail": "A contract needs at least one record."}
                )
            record.delete()
        return

    if scope == "record_added":
        if record:
            record.delete()

        record = ContractRecord.objects.create(
            contract=draft,
            lineage_id=uuid.UUID(lineage),
            order=theirs_record.order,
            **{name: getattr(theirs_record, name) for name in RECORD_ATTRIBUTES},
        )

        for field in theirs_record.fields.all():
            _create_field(record, field, field.order)
        return

    if record is None:
        raise ValidationError(
            {"detail": "The record this change belongs to was removed from the draft."}
        )

    if scope in RECORD_SCOPES:
        setattr(record, RECORD_SCOPES[scope], after)
        record.save()
        return

    if scope == "field_order":
        _reorder_like(list(record.fields.all()), list(theirs_record.fields.all()))
        return

    field = _fields(record).get(change["field_lineage"])

    if scope == "field_removed":
        if field:
            field.delete()
        return

    if scope == "field_added":
        if field:
            field.delete()
            record = ContractRecord.objects.get(pk=record.pk)

        _add_field(record, theirs_record, change["field_lineage"])
        return

    if field is None:
        raise ValidationError(
            {"detail": "The field this change belongs to was removed from the draft."}
        )

    setattr(field, FIELD_SCOPES[scope], after)
    field.save()


@transaction.atomic
def decide(proposal, key: str, decision: str, user, value_hash: str) -> None:
    """Accepts a change into the draft, or declines it."""
    if proposal.status != Proposal.Status.SUBMITTED:
        raise ValidationError({"detail": "The client has not sent these changes."})

    change = next((item for item in list_changes(proposal) if item["key"] == key), None)

    if not change or not (is_open(change) or change["status"] == "declined"):
        raise ValidationError({"detail": "That change is no longer waiting."})

    if change["value_hash"] != value_hash:
        raise ValidationError(
            {"detail": "The client has changed this since you loaded it."}
        )

    if decision == ChangeDecision.Decision.ACCEPTED:
        draft = load(proposal.review.contract_id)
        theirs = load(proposal.copy_id)
        values = _values(load(proposal.base_id), theirs, draft, change)
        _apply(draft, theirs, change, values[1])
        draft.updated_by = user
        draft.revision += 1
        draft.save()

    ChangeDecision.objects.update_or_create(
        proposal=proposal,
        key=key,
        defaults={
            "value_hash": value_hash,
            "decision": decision,
            "decided_by": user,
        },
    )

    if not any(is_open(item) for item in list_changes(proposal)):
        proposal.status = Proposal.Status.RESOLVED
        proposal.save(update_fields=["status"])
