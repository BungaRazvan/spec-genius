"""Where documents live, and how they stay in step with the contract's rows.

Every change goes through a locked database row, so the server holds no state in
memory and any number of processes can serve the same draft.
"""

import uuid

from django.db import transaction
from django.utils import timezone

from contracts.collab import document
from contracts.collab.document import INTERNAL, SHARED, Rejected
from contracts.models import (
    CollabChange,
    CollabDocument,
    CollabTicket,
    Contract,
    ContractField,
    ContractRecord,
    Party,
)
from contracts.serializers.contract import ContractDetailSerializer
from contracts.serializers.contract_schedule import ContractScheduleSerializer
from contracts.services.snapshots import load as load_contract

Delta = tuple[str, bytes]


def _locked(contract_id) -> dict[str, CollabDocument]:
    return {
        item.channel: item
        for item in CollabDocument.objects.select_for_update().filter(
            contract_id=contract_id
        )
    }


def is_open(contract_id) -> bool:
    return CollabDocument.objects.filter(contract_id=contract_id).exists()


def has_pending(contract_id) -> bool:
    return CollabDocument.objects.filter(contract_id=contract_id, dirty=True).exists()


@transaction.atomic
def open_documents(contract_id) -> tuple[dict[str, CollabDocument], list[Delta]]:
    """Each channel's document, and what editors already here need to be told."""
    deltas = []

    if not is_open(contract_id):
        contract = load_contract(contract_id)

        for channel in (SHARED, INTERNAL):
            doc = document.load()
            document.write(doc, channel, document.from_rows(contract, channel))
            CollabDocument.objects.create(
                contract=contract,
                channel=channel,
                state=doc.get_update(),
                revision=contract.revision,
            )
    else:
        deltas = flush(contract_id)
        revision = Contract.objects.values_list("revision", flat=True).get(
            pk=contract_id
        )

        # Only for rows changed some other way: an unfinished value that could
        # not be written back must not be replaced just because someone joined.
        if any(row.revision != revision for row in _locked(contract_id).values()):
            deltas += refresh(contract_id)

    return _locked(contract_id), deltas


def _other_rows_use(contract_id, content: dict, before: dict) -> bool:
    """Whether a new id in the document already belongs to another contract."""
    for group, model, path in (
        ("records", ContractRecord, "contract_id"),
        ("fields", ContractField, "record__contract_id"),
    ):
        new = set(content[group]) - set(before[group])

        if (
            new
            and model.objects.filter(pk__in=new).exclude(**{path: contract_id}).exists()
        ):
            return True

    return False


@transaction.atomic
def apply_update(
    contract_id, channel: str, update: bytes, user, side: str, session=None
) -> None:
    """Stores an update, or raises Rejected and stores nothing."""
    row = _locked(contract_id).get(channel)

    if not row:
        raise Rejected("This draft is no longer being edited.")

    try:
        old = document.load(row.state)
        new = document.load(row.state)
        new.apply_update(update)
        before = document.read(old, channel)
        after = document.read(new, channel)
        state = new.get_update()
    except Rejected:
        raise
    except Exception as exc:
        raise Rejected("That change could not be read.") from exc

    if len(state) > document.MAX_STATE_BYTES:
        raise Rejected("This contract is too large to edit together.")

    document.check_values(channel, before, after)

    if _other_rows_use(contract_id, after, before):
        raise Rejected("That identifier is already used.")

    if side == CollabTicket.Side.CLIENT:
        base_patterns = {}

        if session:
            base_patterns = {
                str(field.lineage_id): (field.validation_rules or {}).get("pattern")
                for field in ContractField.objects.filter(
                    record__contract_id=session.base_id
                )
            }

        document.check_client(before, after, base_patterns)

    row.state = state
    row.dirty = True
    row.updated_by = user
    row.save()

    if session:
        for target, attribute in document.changed(before, after):
            CollabChange.objects.update_or_create(
                session=session,
                target=target,
                attribute=attribute,
                defaults={"user": user, "side": side},
            )


def _save_rows(contract: Contract, shared: dict, internal: dict, user) -> None:
    serializer = ContractDetailSerializer()

    for name, value in shared["meta"].items():
        if name == "encoding" and not document.is_encoding(value):
            continue

        setattr(contract, name, value)

    meta = internal["meta"]

    if "party" in meta:
        party = meta["party"]

        if (
            party is None
            or Party.objects.filter(
                pk=party, tenant=contract.tenant, is_defunct=False
            ).exists()
        ):
            contract.party_id = party

    contract.updated_by = user or contract.updated_by
    contract.revision += 1
    contract.save()

    if "schedules" in meta:
        schedules = ContractScheduleSerializer(data=meta["schedules"], many=True)

        # A half-typed schedule stays in the document until it is valid.
        if schedules.is_valid():
            serializer._sync_schedules(contract, list(schedules.validated_data))

    records = []

    for record_id, values in sorted(
        shared["records"].items(), key=lambda item: (item[1].get("order", 0), item[0])
    ):
        fields = []

        for field_id, field in sorted(
            shared["fields"].items(),
            key=lambda item: (item[1].get("order", 0), item[0]),
        ):
            if field.get("record") != record_id:
                continue

            item = {key: value for key, value in field.items() if key != "record"}
            item.update(internal["fields"].get(field_id, {}))
            item["id"] = uuid.UUID(field_id)
            item["order"] = len(fields)

            if not item.get("lineage_id"):
                item.pop("lineage_id", None)

            fields.append(item)

        record = dict(values, id=uuid.UUID(record_id), fields=fields)
        record["order"] = len(records)

        if not record.get("lineage_id"):
            record.pop("lineage_id", None)

        records.append(record)

    # A field now under another record is made afresh there; the sync cannot
    # move a row, and would fail every write from then on.
    homes = {
        item["id"]: record["id"] for record in records for item in record["fields"]
    }

    for row in ContractField.objects.filter(
        record__contract=contract, pk__in=homes
    ).only("id", "record_id"):
        if row.record_id != homes[row.id]:
            row.delete()

    serializer._sync_records_and_fields(contract, records)


def _rewrite(row: CollabDocument, content: dict) -> Delta | None:
    """Writes `content` into a stored document; returns what that changed."""
    doc = document.load(row.state)
    seen = doc.get_state()
    before = doc.get_update()
    document.write(doc, row.channel, content)
    state = doc.get_update()

    if state == before:
        return None

    row.state = state

    return row.channel, doc.get_update(seen)


@transaction.atomic
def flush(contract_id) -> list[Delta]:
    """Writes pending edits to the rows. Returns updates to pass on to editors."""
    rows = _locked(contract_id)

    if not any(row.dirty for row in rows.values()):
        return []

    contract = Contract.objects.select_for_update().get(pk=contract_id)

    # Published or archived meanwhile: its content no longer takes edits.
    if contract.status != Contract.Status.DRAFT or contract.is_defunct:
        drop(contract_id)
        return []

    readings = {
        channel: document.read(document.load(row.state), channel)
        for channel, row in rows.items()
    }
    author = next(
        (
            row.updated_by
            for row in sorted(rows.values(), key=lambda r: r.updated_at, reverse=True)
            if row.updated_by
        ),
        None,
    )
    _save_rows(contract, readings[SHARED], readings[INTERNAL], author)
    contract = load_contract(contract_id)
    deltas = []

    # New rows were given a lineage, which editors need to see.
    content = document.from_rows(contract, SHARED)
    lineages = {
        group: {
            key: {"lineage_id": value["lineage_id"]}
            for key, value in content[group].items()
            if key in readings[SHARED][group]
        }
        for group in ("records", "fields")
    }
    doc = document.load(rows[SHARED].state)
    seen = doc.get_state()
    missing = [
        (group, key)
        for group in ("records", "fields")
        for key in lineages[group]
        if not readings[SHARED][group][key].get("lineage_id")
    ]

    if missing:
        with doc.transaction():
            for group, key in missing:
                doc.get(group, type=document.Map)[key]["lineage_id"] = lineages[group][
                    key
                ]["lineage_id"]

        rows[SHARED].state = doc.get_update()
        deltas.append((SHARED, doc.get_update(seen)))

    for row in rows.values():
        row.dirty = False
        row.revision = contract.revision
        row.save()

    return deltas


@transaction.atomic
def refresh(contract_id) -> list[Delta]:
    """Brings open documents up to date after the rows were changed directly."""
    rows = _locked(contract_id)

    if not rows:
        return []

    contract = load_contract(contract_id)
    deltas = []

    for row in rows.values():
        delta = _rewrite(row, document.from_rows(contract, row.channel))
        row.revision = contract.revision
        row.save()

        if delta:
            deltas.append(delta)

    return deltas


def drop(contract_id) -> None:
    CollabDocument.objects.filter(contract_id=contract_id).delete()
