import uuid

from django.db import migrations


def assign_lineage(apps, schema_editor):
    """Records and fields with one name across a version family share a lineage."""
    ContractRecord = apps.get_model("contracts", "ContractRecord")
    ContractField = apps.get_model("contracts", "ContractField")
    records, fields, used = {}, {}, set()

    def lineage(known, key, contract_id):
        value = known.setdefault(key, uuid.uuid4())

        # A name repeated inside one contract must not share a lineage.
        if (contract_id, value) in used:
            value = uuid.uuid4()

        used.add((contract_id, value))
        return value

    for record in ContractRecord.objects.select_related("contract").order_by(
        "contract__created_at", "order", "name"
    ):
        family = record.contract.version_family
        record.lineage_id = lineage(records, (family, record.name), record.contract_id)
        record.save(update_fields=["lineage_id"])

        for field in ContractField.objects.filter(record=record).order_by(
            "order", "name"
        ):
            key = (record.lineage_id, field.name)
            field.lineage_id = lineage(fields, key, record.contract_id)
            field.save(update_fields=["lineage_id"])


def copy_comments(apps, schema_editor):
    Old = apps.get_model("contracts", "ContractFieldDiscussionComment")
    Comment = apps.get_model("contracts", "ContractComment")

    for old in Old.objects.select_related("field__record__contract"):
        Comment.objects.create(
            id=old.id,
            version_family=old.field.record.contract.version_family,
            record_lineage=old.field.record.lineage_id,
            field_lineage=old.field.lineage_id,
            visibility="internal",
            author_id=old.author_id,
            body=old.body,
        )
        # auto_now_add ignores a value given to create().
        Comment.objects.filter(id=old.id).update(created_at=old.created_at)


class Migration(migrations.Migration):
    dependencies = [("contracts", "0010_review_rounds")]

    operations = [
        migrations.RunPython(assign_lineage, migrations.RunPython.noop),
        migrations.RunPython(copy_comments, migrations.RunPython.noop),
    ]
