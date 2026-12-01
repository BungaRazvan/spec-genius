from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("contracts", "0002_contractrecord_contractfield_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="contract",
            name="description",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="contract",
            name="format_config",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="contract",
            name="delivery_config",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
