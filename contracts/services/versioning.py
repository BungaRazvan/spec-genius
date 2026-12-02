import datetime

from contracts.models import ContractField, Contract, ContractRecord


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


def _build_contract_diff(base: Contract, target: Contract) -> dict:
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
    ) -> None:
        changes.append(
            {
                "impact": impact,
                "category": category,
                "scope": scope,
                "record_name": record_name,
                "field_name": field_name,
                "summary": summary,
                "old_value": old_value,
                "new_value": new_value,
                "changed_by_name": changed_by.name,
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

    base_schedules = [
        (s.name, s.cadence, s.timezone, s.cron_expression, s.is_active)
        for s in base.schedules.all()
    ]
    target_schedules = [
        (s.name, s.cadence, s.timezone, s.cron_expression, s.is_active)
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

    if len(base_records) == 1 and len(target_records) == 1:
        paired_records = [(base_records[0], target_records[0])]
        removed_records = []
        added_records = []
    else:
        base_by_name = {r.name: r for r in base_records}
        target_by_name = {r.name: r for r in target_records}
        paired_records = [
            (base_by_name[name], target_by_name[name])
            for name in base_by_name.keys() & target_by_name.keys()
        ]
        removed_records = [
            r for name, r in base_by_name.items() if name not in target_by_name
        ]
        added_records = [
            r for name, r in target_by_name.items() if name not in base_by_name
        ]

    for rec in removed_records:
        rec_label = _display_record_name(base, rec, len(base_records))
        add_change(
            impact="breaking",
            category="record",
            scope="record_removed",
            record_name=rec_label,
            field_name=rec.name,
            summary=f"Removed sheet/record '{rec.name}'",
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    for rec in added_records:
        rec_label = _display_record_name(target, rec, len(target_records))
        add_change(
            impact="additive",
            category="record",
            scope="record_added",
            record_name=rec_label,
            field_name=rec.name,
            summary=f"Added sheet/record '{rec.name}'",
            changed_by=target.updated_by,
            changed_at=target.updated_at,
        )

    # 3. Record settings & fields (matched by field.name)
    for base_rec, target_rec in paired_records:
        rec_label = _display_record_name(target, target_rec, len(target_records))

        if base_rec.name != target_rec.name and (
            target.format == Contract.Format.EXCEL or len(target_records) > 1
        ):
            add_change(
                impact="note",
                category="record",
                scope="record_renamed",
                record_name=rec_label,
                field_name=target_rec.name,
                summary=f"Renamed sheet/record from '{base_rec.name}' to '{target_rec.name}'",
                old_value=base_rec.name,
                new_value=target_rec.name,
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        if base_rec.description != target_rec.description:
            add_change(
                impact="note",
                category="record",
                scope="record_description",
                record_name=rec_label,
                field_name="Sheet / record notes",
                summary="Updated sheet/record description",
                old_value=base_rec.description or None,
                new_value=target_rec.description or None,
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        if (base_rec.format_settings or {}) != (target_rec.format_settings or {}):
            add_change(
                impact="breaking",
                category="record",
                scope="format_settings",
                record_name=rec_label,
                field_name="Specification details",
                summary="Updated layout/format settings",
                old_value=base_rec.format_settings,
                new_value=target_rec.format_settings,
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        base_field_list = list(base_rec.fields.all())
        target_field_list = list(target_rec.fields.all())
        base_fields = {f.name: f for f in base_field_list}
        target_fields = {f.name: f for f in target_field_list}

        unmatched_base = [f for f in base_field_list if f.name not in target_fields]
        unmatched_target = [f for f in target_field_list if f.name not in base_fields]

        # Pair single/same-type unmatched fields at same order as likely renames
        renamed_pairs: list[tuple[ContractField, ContractField]] = []
        used_base_ids = set()
        used_target_ids = set()

        for tf in unmatched_target:
            candidate = next(
                (
                    bf
                    for bf in unmatched_base
                    if bf.id not in used_base_ids
                    and bf.order == tf.order
                    and bf.field_type == tf.field_type
                ),
                None,
            )
            if candidate:
                renamed_pairs.append((candidate, tf))
                used_base_ids.add(candidate.id)
                used_target_ids.add(tf.id)

        for old_f, new_f in renamed_pairs:
            add_change(
                impact="breaking",
                category="field",
                scope="field_renamed",
                record_name=rec_label,
                field_name=new_f.name,
                summary=f"Renamed field from '{old_f.name}' to '{new_f.name}'",
                old_value=old_f.name,
                new_value=new_f.name,
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        for old_f in unmatched_base:
            if old_f.id in used_base_ids:
                continue

            add_change(
                impact="breaking",
                category="field",
                scope="field_removed",
                record_name=rec_label,
                field_name=old_f.name,
                summary=f"Removed field '{old_f.name}'",
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        for new_f in unmatched_target:
            if new_f.id in used_target_ids:
                continue
            is_strict_required = bool(new_f.required and not new_f.nullable)

            add_change(
                impact="breaking" if is_strict_required else "additive",
                category="field",
                scope="field_added",
                record_name=rec_label,
                field_name=new_f.name,
                summary=f"Added {'required' if is_strict_required else 'optional'} field '{new_f.name}' ({new_f.field_type})",
                changed_by=target.updated_by,
                changed_at=target.updated_at,
            )

        for name, new_f in target_fields.items():
            if name not in base_fields:
                continue
            old_f = base_fields[name]

            if old_f.field_type != new_f.field_type:
                add_change(
                    impact="breaking",
                    category="field",
                    scope="field_type",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Changed type of '{name}' from {old_f.field_type} to {new_f.field_type}",
                    old_value=old_f.field_type,
                    new_value=new_f.field_type,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if old_f.required != new_f.required:
                add_change(
                    impact="breaking" if new_f.required else "additive",
                    category="field",
                    scope="required",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Marked '{name}' as {'required' if new_f.required else 'optional'}",
                    old_value=old_f.required,
                    new_value=new_f.required,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if old_f.nullable != new_f.nullable:
                add_change(
                    impact="breaking" if not new_f.nullable else "additive",
                    category="field",
                    scope="nullable",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Changed empty-allowed on '{name}' from {old_f.nullable} to {new_f.nullable}",
                    old_value=old_f.nullable,
                    new_value=new_f.nullable,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if (old_f.validation_rules or {}) != (new_f.validation_rules or {}):
                add_change(
                    impact="breaking",
                    category="field",
                    scope="validation_rules",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Updated validation rules on '{name}'",
                    old_value=old_f.validation_rules,
                    new_value=new_f.validation_rules,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if old_f.is_deprecated != new_f.is_deprecated:
                add_change(
                    impact="note",
                    category="field",
                    scope="is_deprecated",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"{'Deprecated' if new_f.is_deprecated else 'Un-deprecated'} field '{name}'",
                    old_value=old_f.is_deprecated,
                    new_value=new_f.is_deprecated,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if old_f.business_note != new_f.business_note:
                add_change(
                    impact="note",
                    category="field",
                    scope="business_note",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Updated business note on '{name}'",
                    old_value=old_f.business_note or None,
                    new_value=new_f.business_note or None,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if old_f.technical_note != new_f.technical_note:
                add_change(
                    impact="note",
                    category="field",
                    scope="technical_note",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Updated technical note on '{name}'",
                    old_value=old_f.technical_note or None,
                    new_value=new_f.technical_note or None,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
                )

            if (old_f.sample_config or {}) != (new_f.sample_config or {}):
                add_change(
                    impact="note",
                    category="field",
                    scope="sample_config",
                    record_name=rec_label,
                    field_name=name,
                    summary=f"Updated example value on '{name}'",
                    old_value=old_f.sample_config,
                    new_value=new_f.sample_config,
                    changed_by=target.updated_by,
                    changed_at=target.updated_at,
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
