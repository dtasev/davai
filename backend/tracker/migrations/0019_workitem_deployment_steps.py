from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("tracker", "0018_rename_progress_proof_to_git_proof"),
    ]

    operations = [
        migrations.AddField(
            model_name="workitem",
            name="deployment_steps",
            field=models.TextField(
                blank=True,
                default="",
                help_text="Steps to deploy this work item to production.",
            ),
        ),
    ]
