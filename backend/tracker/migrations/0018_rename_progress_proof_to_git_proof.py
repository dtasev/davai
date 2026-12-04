from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("tracker", "0017_workitem_session_url"),
    ]

    operations = [
        migrations.RenameField(
            model_name="progress",
            old_name="proof",
            new_name="git_proof",
        ),
        migrations.AlterField(
            model_name="progress",
            name="git_proof",
            field=models.CharField(
                blank=True,
                max_length=500,
                help_text="Full GitHub URL for the commit SHA or pull request.",
            ),
        ),
    ]
