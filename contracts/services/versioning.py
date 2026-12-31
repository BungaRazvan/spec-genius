import datetime

from contracts.models import (
    Contract,
    ContractField,
    ContractRecord,
    ContractSchedule,
)

FIELD_ATTRIBUTES = (
    "name",
    "target_name",
    "field_type",
    "required",
    "nullable",
    "sensitivity",
    "business_note",
    "technical_note",
    "validation_rules",
    "sample_config",
    "is_deprecated",
    "is_primary_key",
    "is_unique",
    "references",
)
KEY_ATTRIBUTES = ("is_primary_key", "is_unique", "references")
# Diff entries that only people who may see that feature are shown.
DATA_MODEL_SCOPES = ("primary_key", "unique", "reference")
WORKFLOW_SCOPES = ("workflow",)
DELIVERY_PROFILE_SCOPES = ("delivery_config",)
RECORD_ATTRIBUTES = ("name", "description", "format_settings", "rules")


def duplicate_contract(
    source: Contract,
    *,
    title: str,
    version: str,
    created_by,
    version_family=None,
    kind: str = Contract.Kind.STANDARD,
    parent_version: Contract | None = None,
) -> Contract:
    """A full copy of a contract as a new draft, keeping field and record lineage."""
    contract_data = dict(
        tenant=source.tenant,
        team=source.team,
        party=source.party,
        title=title,
        description=source.description,
        domain=source.domain,
        direction=source.direction,
        status=Contract.Status.DRAFT,
        version=version,
        format=source.format,
        encoding=source.encoding,
        delivery_method=source.delivery_method,
        filename_pattern=source.filename_pattern,
        format_config=dict(source.format_config),
        delivery_config=dict(source.delivery_config),
        workflow=source.workflow,
        created_by=created_by,
        kind=kind,
        parent_version=parent_version,
    )
    if version_family is not None:
        contract_data["version_family"] = version_family

    cloned = Contract.objects.create(**contract_data)

    for schedule in source.schedules.all():
        ContractSchedule.objects.create(
            contract=cloned,
            name=schedule.name,
            cadence=schedule.cadence,
            timezone=schedule.timezone,
            cron_expression=schedule.cron_expression,
            schedule_config=dict(schedule.schedule_config),
            is_active=schedule.is_active,
        )

    for record in source.records.all():
        cloned_record = ContractRecord.objects.create(
            contract=cloned,
            lineage_id=record.lineage_id,
            order=record.order,
            **{name: getattr(record, name) for name in RECORD_ATTRIBUTES},
        )
        ContractField.objects.bulk_create(
            [
                ContractField(
                    record=cloned_record,
                    lineage_id=field.lineage_id,
                    order=field.order,
                    **{name: getattr(field, name) for name in FIELD_ATTRIBUTES},
                )
                for field in record.fields.all()
            ]
        )

    return cloned


def _actor_label(user) -> str | None:
    if not user:
        return None
    full_name = getattr(user, "get_full_name", lambda: "")().strip()
    return full_name or getattr(user, "email", None) or str(user)


def _display_record_name(
    contract: Contract, record: ContractRecord, total_records: int
) -> str | None:
    if contract.format == Contract.Format.EXCEL or total_records > 1:
        return record.name

    if record.name and record.name.strip().lower() not in {
        "mainrecord",
        "main_record",
        "default",
        "record",
    }:
        return record.name.strip()

    return None


def _match(base_items: list, target_items: list, strict: bool):
    """Pairs of the same record or field in two contracts, then the leftovers.

    Lineage decides. Unless strict, items without a shared lineage (versions
    made before lineage existed) are also paired by name.
    """
    by_lineage = {item.lineage_id: item for item in target_items}
    pairs = [
        (item, by_lineage.pop(item.lineage_id))
        for item in base_items
        if item.lineage_id in by_lineage
    ]
    paired = {item.id for pair in pairs for item in pair}
    removed = [item for item in base_items if item.id not in paired]
    added = [item for item in target_items if item.id not in paired]

    if not strict:
        by_name = {item.name: item for item in added}

        for item in list(removed):
            other = by_name.pop(item.name, None)

            if other is not None:
                pairs.append((item, other))
                removed.remove(item)
                added.remove(other)

    pairs.sort(key=lambda pair: (pair[1].order, pair[1].name))

    return pairs, removed, added


def change_key(scope: str, record_lineage=None, field_lineage=None) -> str:
    return f"{scope}|{record_lineage or ''}|{field_lineage or ''}"


def _build_contract_diff(
    base: Contract, target: Contract, *, strict_lineage: bool = False
) -> dict:
    changes: list[dict] = []

    def add_change(
        *,
        impact: str,
        category: str,
        scope: str,
        summary: str,
        changed_by,
        changed_at: datetime.datetime,
        record_name: str | None = None,
        field_name: str | None = None,
        old_value=None,
        new_value=None,
        record_lineage=None,
        field_lineage=None,
    ) -> None:
        changes.append(
            {
                "key": change_key(scope, record_lineage, field_lineage),
                "record_lineage": str(record_lineage) if record_lineage else None,
                "field_lineage": str(field_lineage) if field_lineage else None,
                "impact": impact,
                "category": category,
                "scope": scope,
                "record_name": record_name,
                "field_name": field_name,
                "summary": summary,
                "old_value": old_value,
                "new_value": new_value,
                "changed_by_name": getattr(changed_by, "name", None),
                "changed_at": changed_at,
            }
        )

    # 1. Contract title, spec details & delivery
    if base.title != target.title:
        add_change(
            impact="note",
            category="contract",
            scope="title_renamed",
            field_name=target.title,
            summary=f"Renamed contract from '{base.title}' to '{target.title}'",
            old_value=base.title,
            new_value=target.title,
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    if base.description != target.description:
        add_change(
            impact="note",
            category="contract",
            scope="description",
            field_name="Specification details",
            summary="Updated specification description",
            old_value=base.description or None,
            new_value=target.description or None,
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    for attr, label, impact in [
        ("format", "file format", "breaking"),
        ("encoding", "text encoding", "breaking"),
        ("delivery_method", "delivery method", "breaking"),
        ("filename_pattern", "filename pattern", "breaking"),
    ]:
        old_val = getattr(base, attr)
        new_val = getattr(target, attr)
        if old_val != new_val:
            add_change(
                impact=impact,
                category="delivery" if "delivery" in attr else "contract",
                scope=attr,
                field_name=label.title(),
                summary=f"Changed {label} from '{old_val}' to '{new_val}'",
                old_value=old_val,
                new_value=new_val,
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

    if (base.format_config or {}) != (target.format_config or {}):
        add_change(
            impact="breaking",
            category="contract",
            scope="format_config",
            field_name="Specification details",
            summary="Updated specification format configuration",
            old_value=base.format_config,
            new_value=target.format_config,
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    if (base.delivery_config or {}) != (target.delivery_config or {}):
        add_change(
            impact="breaking",
            category="delivery",
            scope="delivery_config",
            field_name="Partner delivery method",
            summary="Changed the partner delivery method",
            old_value=base.delivery_config or None,
            new_value=target.delivery_config or None,
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    if (base.workflow or {}) != (target.workflow or {}):
        add_change(
            impact="note",
            category="contract",
            scope="workflow",
            field_name="Processing workflow",
            summary="Updated processing workflow",
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    base_schedules = [
        (
            s.name,
            s.cadence,
            s.timezone,
            s.cron_expression,
            s.schedule_config,
            s.is_active,
        )
        for s in base.schedules.all()
    ]
    target_schedules = [
        (
            s.name,
            s.cadence,
            s.timezone,
            s.cron_expression,
            s.schedule_config,
            s.is_active,
        )
        for s in target.schedules.all()
    ]
    if base_schedules != target_schedules:
        add_change(
            impact="note",
            category="delivery",
            scope="schedules",
            field_name="Delivery schedule",
            summary="Updated delivery schedule configuration",
            old_value=base_schedules,
            new_value=target_schedules,
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    # 2. Records / sheets
    base_records = list(base.records.all())
    target_records = list(target.records.all())
    paired_records, removed_records, added_records = _match(
        base_records, target_records, strict_lineage
    )

    if not strict_lineage and len(base_records) == 1 and len(target_records) == 1:
        paired_records = [(base_records[0], target_records[0])]
        removed_records = []
        added_records = []

    stamp = {"changed_by": target.updated_by, "changed_at": target.updated_at}
    flat = target.format in (
        Contract.Format.CSV,
        Contract.Format.TXT,
        Contract.Format.EXCEL,
    )

    for rec in removed_records:
        add_change(
            impact="breaking",
            category="record",
            scope="record_removed",
            record_name=_display_record_name(base, rec, len(base_records)),
            record_lineage=rec.lineage_id,
            field_name=rec.name,
            summary=f"Removed sheet/record '{rec.name}'",
            **stamp,
        )

    for rec in added_records:
        add_change(
            impact="additive",
            category="record",
            scope="record_added",
            record_name=_display_record_name(target, rec, len(target_records)),
            record_lineage=rec.lineage_id,
            field_name=rec.name,
            summary=f"Added sheet/record '{rec.name}'",
            **stamp,
        )

    old_order = [
        old.name for old, _ in sorted(paired_records, key=lambda p: p[0].order)
    ]
    new_order = [old.name for old, _ in paired_records]

    if old_order != new_order:
        add_change(
            impact="breaking" if target.format == Contract.Format.EXCEL else "note",
            category="record",
            scope="record_order",
            field_name="Sheet order",
            summary="Reordered sheets/records",
            old_value=old_order,
            new_value=new_order,
            **stamp,
        )

    # 3. Record settings & fields
    def link_name(contract, link) -> str | None:
        if not link:
            return None

        for record in contract.records.all():
            if str(record.lineage_id) != link.get("record"):
                continue

            for field in record.fields.all():
                if str(field.lineage_id) == link.get("field"):
                    return f"{record.name}.{field.name}"

        return "a removed field"

    for base_rec, target_rec in paired_records:
        rec_stamp = {
            "record_name": _display_record_name(
                target, target_rec, len(target_records)
            ),
            "record_lineage": base_rec.lineage_id,
            **stamp,
        }

        if base_rec.name != target_rec.name and (
            target.format == Contract.Format.EXCEL or len(target_records) > 1
        ):
            add_change(
                impact="note",
                category="record",
                scope="record_renamed",
                field_name=target_rec.name,
                summary=f"Renamed sheet/record from '{base_rec.name}' to '{target_rec.name}'",
                old_value=base_rec.name,
                new_value=target_rec.name,
                **rec_stamp,
            )

        if base_rec.description != target_rec.description:
            add_change(
                impact="note",
                category="record",
                scope="record_description",
                field_name="Sheet / record notes",
                summary="Updated sheet/record description",
                old_value=base_rec.description or None,
                new_value=target_rec.description or None,
                **rec_stamp,
            )

        if (base_rec.format_settings or {}) != (target_rec.format_settings or {}):
            add_change(
                impact="breaking",
                category="record",
                scope="format_settings",
                field_name="Specification details",
                summary="Updated layout/format settings",
                old_value=base_rec.format_settings,
                new_value=target_rec.format_settings,
                **rec_stamp,
            )

        if (base_rec.rules or []) != (target_rec.rules or []):
            add_change(
                impact="breaking",
                category="record",
                scope="record_rules",
                field_name="Record rules",
                summary="Updated sheet/record rules",
                old_value=base_rec.rules,
                new_value=target_rec.rules,
                **rec_stamp,
            )

        pairs, removed, added = _match(
            list(base_rec.fields.all()),
            list(target_rec.fields.all()),
            strict_lineage,
        )

        if not strict_lineage:
            # A removed and an added field of one type in one place is a rename.
            for new_f in list(added):
                old_f = next(
                    (
                        item
                        for item in removed
                        if item.order == new_f.order
                        and item.field_type == new_f.field_type
                    ),
                    None,
                )

                if old_f:
                    pairs.append((old_f, new_f))
                    removed.remove(old_f)
                    added.remove(new_f)

        for old_f in removed:
            add_change(
                impact="breaking",
                category="field",
                scope="field_removed",
                field_name=old_f.name,
                field_lineage=old_f.lineage_id,
                summary=f"Removed field '{old_f.name}'",
                **rec_stamp,
            )

        for new_f in added:
            is_strict_required = bool(new_f.required and not new_f.nullable)

            add_change(
                impact="breaking" if is_strict_required else "additive",
                category="field",
                scope="field_added",
                field_name=new_f.name,
                field_lineage=new_f.lineage_id,
                summary=f"Added {'required' if is_strict_required else 'optional'} field '{new_f.name}' ({new_f.field_type})",
                **rec_stamp,
            )

        old_order = [
            old.name for old, _ in sorted(pairs, key=lambda p: (p[0].order, p[0].name))
        ]
        new_order = [
            old.name for old, _ in sorted(pairs, key=lambda p: (p[1].order, p[1].name))
        ]

        if old_order != new_order:
            add_change(
                impact="breaking" if flat else "note",
                category="field",
                scope="field_order",
                field_name="Field order",
                summary="Reordered fields",
                old_value=old_order,
                new_value=new_order,
                **rec_stamp,
            )

        for old_f, new_f in pairs:
            name = new_f.name

            def changed(scope, impact, summary, old_value, new_value):
                add_change(
                    impact=impact,
                    category="field",
                    scope=scope,
                    field_name=name,
                    field_lineage=old_f.lineage_id,
                    summary=summary,
                    old_value=old_value,
                    new_value=new_value,
                    **rec_stamp,
                )

            if old_f.name != new_f.name:
                changed(
                    "field_renamed",
                    "breaking",
                    f"Renamed field from '{old_f.name}' to '{name}'",
                    old_f.name,
                    name,
                )

            if old_f.target_name != new_f.target_name:
                changed(
                    "target_name",
                    "breaking" if target.format == Contract.Format.JSON else "note",
                    f"Changed the mapped name of '{name}'",
                    old_f.target_name or None,
                    new_f.target_name or None,
                )

            if old_f.field_type != new_f.field_type:
                changed(
                    "field_type",
                    "breaking",
                    f"Changed type of '{name}' from {old_f.field_type} to {new_f.field_type}",
                    old_f.field_type,
                    new_f.field_type,
                )

            if old_f.required != new_f.required:
                changed(
                    "required",
                    "breaking" if new_f.required else "additive",
                    f"Marked '{name}' as {'required' if new_f.required else 'optional'}",
                    old_f.required,
                    new_f.required,
                )

            if old_f.nullable != new_f.nullable:
                changed(
                    "nullable",
                    "breaking" if not new_f.nullable else "additive",
                    f"Changed empty-allowed on '{name}' from {old_f.nullable} to {new_f.nullable}",
                    old_f.nullable,
                    new_f.nullable,
                )

            if (old_f.validation_rules or {}) != (new_f.validation_rules or {}):
                changed(
                    "validation_rules",
                    "breaking",
                    f"Updated validation rules on '{name}'",
                    old_f.validation_rules,
                    new_f.validation_rules,
                )

            if old_f.sensitivity != new_f.sensitivity:
                changed(
                    "sensitivity",
                    "note",
                    f"Changed sensitivity of '{name}'",
                    old_f.sensitivity,
                    new_f.sensitivity,
                )

            if old_f.is_deprecated != new_f.is_deprecated:
                changed(
                    "is_deprecated",
                    "note",
                    f"{'Deprecated' if new_f.is_deprecated else 'Un-deprecated'} field '{name}'",
                    old_f.is_deprecated,
                    new_f.is_deprecated,
                )

            for scope, attr, label in (
                ("primary_key", "is_primary_key", "primary key"),
                ("unique", "is_unique", "unique"),
            ):
                old_flag, new_flag = getattr(old_f, attr), getattr(new_f, attr)

                if old_flag != new_flag:
                    changed(
                        scope,
                        "additive" if new_flag else "breaking",
                        f"{'Marked' if new_flag else 'Unmarked'} '{name}' as {label}",
                        old_flag,
                        new_flag,
                    )

            if (old_f.references or {}) != (new_f.references or {}):
                old_link = link_name(base, old_f.references)
                new_link = link_name(target, new_f.references)

                changed(
                    "reference",
                    "breaking" if old_link else "additive",
                    (
                        f"Linked '{name}' to {new_link}"
                        if new_link
                        else f"Removed the link from '{name}' to {old_link}"
                    ),
                    old_link,
                    new_link,
                )

            if old_f.business_note != new_f.business_note:
                changed(
                    "business_note",
                    "note",
                    f"Updated business note on '{name}'",
                    old_f.business_note or None,
                    new_f.business_note or None,
                )

            if old_f.technical_note != new_f.technical_note:
                changed(
                    "technical_note",
                    "note",
                    f"Updated technical note on '{name}'",
                    old_f.technical_note or None,
                    new_f.technical_note or None,
                )

            if (old_f.sample_config or {}) != (new_f.sample_config or {}):
                changed(
                    "sample_config",
                    "note",
                    f"Updated example value on '{name}'",
                    old_f.sample_config,
                    new_f.sample_config,
                )

    actor = _actor_label(
        getattr(target, "updated_by", None) or getattr(target, "created_by", None)
    )

    return {
        "base": {
            "id": str(base.id),
            "version": base.version,
            "status": base.status,
            "title": base.title,
        },
        "target": {
            "id": str(target.id),
            "version": target.version,
            "status": target.status,
            "title": target.title,
            "updated_by": actor,
            "updated_at": target.updated_at.isoformat() if target.updated_at else None,
        },
        "summary": {
            "breaking": sum(1 for c in changes if c["impact"] == "breaking"),
            "additive": sum(1 for c in changes if c["impact"] == "additive"),
            "note": sum(1 for c in changes if c["impact"] == "note"),
            "total": len(changes),
        },
        "changes": changes,
    }
