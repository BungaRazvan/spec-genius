import uuid

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("contracts", "0011_review_rounds_data")]

    operations = [
        migrations.AlterField(
            model_name="contractfield",
            name="lineage_id",
            field=models.UUIDField(db_index=True, default=uuid.uuid4, editable=False),
        ),
        migrations.AlterField(
            model_name="contractrecord",
            name="lineage_id",
            field=models.UUIDField(db_index=True, default=uuid.uuid4, editable=False),
        ),
        migrations.DeleteModel(name="ContractFieldDiscussionComment"),
    ]
