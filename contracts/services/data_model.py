"""Keys and links between the fields of a contract's records."""

from rest_framework.exceptions import ValidationError

from contracts.collab.document import MAX_FIELDS, MAX_RECORDS
from contracts.models import ContractField, ContractRecord

FLAGS = ("is_primary_key", "is_unique")


def read(contract) -> dict:
    return {
        "revision": contract.revision,
        "records": [
            {
                "id": str(record.id),
                "lineage_id": str(record.lineage_id),
                "name": record.name,
                "fields": [
                    {
                        "id": str(field.id),
                        "lineage_id": str(field.lineage_id),
                        "name": field.name,
                        "field_type": field.field_type,
                        "is_primary_key": field.is_primary_key,
                        "is_unique": field.is_unique,
                        "references": field.references or {},
                    }
                    for field in record.fields.all()
                ],
            }
            for record in contract.records.all()
        ],
    }


def _fields(contract) -> list[ContractField]:
    return list(
        ContractField.objects.filter(record__contract=contract).select_related("record")
    )


def _link(value, field, targets: dict) -> dict:
    if value == {}:
        return {}

    if not isinstance(value, dict) or set(value) != {"record", "field"}:
        raise ValidationError({"references": "A link names a record and a field."})

    target = targets.get((str(value["record"]), str(value["field"])))

    if target is None:
        raise ValidationError({"references": "That field is not in this contract."})

    if target.pk == field.pk:
        raise ValidationError({"references": "A field cannot link to itself."})

    return {"record": str(value["record"]), "field": str(value["field"])}


def update(contract, changes) -> None:
    """Applies `[{id, is_primary_key?, is_unique?, references?}]`."""
    if not isinstance(changes, list) or not all(isinstance(i, dict) for i in changes):
        raise ValidationError({"fields": "Send a list of fields."})

    fields = _fields(contract)
    by_id = {str(field.id): field for field in fields}
    targets = {
        (str(field.record.lineage_id), str(field.lineage_id)): field for field in fields
    }
    changed = {}

    for item in changes:
        field = by_id.get(str(item.get("id")))

        if field is None:
            raise ValidationError({"fields": "That field is not in this contract."})

        for flag in FLAGS:
            if flag in item:
                if not isinstance(item[flag], bool):
                    raise ValidationError({flag: "Must be true or false."})

                setattr(field, flag, item[flag])

        if "references" in item:
            field.references = _link(item["references"], field, targets)

        changed[field.pk] = field

    ContractField.objects.bulk_update(changed.values(), [*FLAGS, "references"])


def record_names(contract) -> set[str]:
    return {
        name.casefold()
        for name in ContractRecord.objects.filter(contract=contract).values_list(
            "name", flat=True
        )
    }


def _primary_key(fields) -> str | None:
    keys = [field for field in fields if field.is_primary_key]

    return keys[0].name if len(keys) == 1 else None


def _placeholder(records) -> ContractRecord | None:
    """The empty record every new contract starts with."""
    if (
        len(records) == 1
        and records[0].name.casefold() == "default"
        and not records[0].fields.all()
    ):
        return records[0]

    return None


def preview(contract, schema) -> dict:
    """What an import would do, without doing it."""
    existing = record_names(contract)

    return {
        "records": [
            {
                "name": table.name,
                "skipped": key in existing,
                "fields": [
                    {
                        "name": column.name,
                        "field_type": column.field_type,
                        "required": column.required,
                        "is_primary_key": column.is_primary_key,
                        "is_unique": column.is_unique,
                        "link": (
                            ".".join(filter(None, column.references))
                            if column.references
                            else None
                        ),
                    }
                    for column in table.columns.values()
                ],
            }
            for key, table in schema.tables.items()
        ],
        "warnings": schema.warnings,
    }


def import_schema(contract, schema) -> None:
    """Makes a record of every table that does not share a record's name.

    Call inside a transaction that holds the contract.
    """
    records = list(contract.records.prefetch_related("fields"))
    placeholder = _placeholder(records)

    if placeholder:
        records.remove(placeholder)

    existing = {record.name.casefold() for record in records}
    tables = [table for key, table in schema.tables.items() if key not in existing]

    if not tables:
        raise ValidationError({"detail": "Every table already has a record."})

    field_count = sum(len(record.fields.all()) for record in records)

    if len(records) + len(tables) > MAX_RECORDS:
        raise ValidationError(
            {"detail": f"A contract can have up to {MAX_RECORDS} records."}
        )

    if field_count + sum(len(table.columns) for table in tables) > MAX_FIELDS:
        raise ValidationError(
            {"detail": f"A contract can have up to {MAX_FIELDS} fields."}
        )

    if placeholder:
        placeholder.delete()

    order = max((record.order for record in records), default=-1) + 1
    made = []

    for offset, table in enumerate(tables):
        record = ContractRecord.objects.create(
            contract=contract, name=table.name, order=order + offset
        )
        fields = ContractField.objects.bulk_create(
            [
                ContractField(
                    record=record,
                    order=position,
                    name=column.name,
                    field_type=column.field_type,
                    required=column.required,
                    nullable=not column.required,
                    validation_rules=column.validation_rules,
                    is_primary_key=column.is_primary_key,
                    is_unique=column.is_unique,
                )
                for position, column in enumerate(table.columns.values())
            ]
        )
        made.append((table, record, fields))

    # Links last: every record now exists, including those the tables point at.
    known = {record.name.casefold(): (record, record.fields.all()) for record in records}
    known.update(
        {table.name.casefold(): (record, fields) for table, record, fields in made}
    )
    linked = []

    for table, _record, fields in made:
        for column, field in zip(table.columns.values(), fields):
            if not column.references:
                continue

            table_name, column_name = column.references
            record, targets = known.get(table_name.casefold(), (None, []))
            wanted = column_name or _primary_key(targets)
            target = next(
                (
                    item
                    for item in targets
                    if wanted and item.name.casefold() == wanted.casefold()
                ),
                None,
            )

            if target and target.pk != field.pk:
                field.references = {
                    "record": str(record.lineage_id),
                    "field": str(target.lineage_id),
                }
                linked.append(field)

    ContractField.objects.bulk_update(linked, ["references"])
