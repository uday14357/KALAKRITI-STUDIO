import uuid
from django.conf import settings
from django.db import models


def generate_uuid():
    """Use time-ordered UUIDv7 (Python 3.14+) for better Postgres B-tree locality."""
    uuid7_fn = getattr(uuid, "uuid7", None)
    return uuid7_fn() if uuid7_fn is not None else uuid.uuid4()


class TimeStampedUUIDModel(models.Model):
    id = models.UUIDField(primary_key=True, default=generate_uuid, editable=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class OwnerScopedModel(TimeStampedUUIDModel):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="%(app_label)s_%(class)s_set",
        db_index=True,
    )

    class Meta:
        abstract = True
